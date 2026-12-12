import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { gh, storeMode } from '@/lib/admin/store'

/*
 * The contact form's inbox. Server-only. Uses the same setting as the content store:
 *
 * - "github": each message becomes an issue labelled "inbox" in the site repository. The repository
 *             must be private: visitors' names and emails would be public otherwise, so on a public
 *             repository the inbox stays off.
 *             "Done" closes the issue, "Move back" reopens it. GITHUB_TOKEN needs
 *             "Issues: Read and write" for this, on top of "Contents" for saving content.
 * - "local":  development without a token. Messages go to .data/inbox.json (not committed).
 * - "none":   production without a token. Messages can't be kept, so the form says so.
 */

export type InboxMessage = {
  id: string
  ref: string
  name: string
  email: string
  topics: string[]
  budget: string | null
  message: string
  receivedAt: string
  done: boolean
  /** The GitHub issue, in "github" mode. */
  url?: string
}

export type NewMessage = Omit<InboxMessage, 'id' | 'receivedAt' | 'done' | 'url'>

export class InboxNotConfigured extends Error {}

const LABEL = 'inbox'
const LOCAL_FILE = () => path.join(process.cwd(), '.data', 'inbox.json')

/* The issue body carries the message twice: readable text for GitHub, and the exact fields as
   base64 JSON in an HTML comment (base64 so nothing a visitor types can end the comment early). */
const DATA = /<!-- inbox-data ([A-Za-z0-9+/=]+) -->/

function issueBody(m: NewMessage & { receivedAt: string }) {
  // Everything a visitor typed goes inside a code block, so it can't @mention anyone or link issues.
  const text = [
    `From: ${m.name} <${m.email}>`,
    `Interested in: ${m.topics.length ? m.topics.join(', ') : 'not specified'}`,
    `Budget: ${m.budget ?? 'not specified'}`,
    `Reference: ${m.ref}`,
    '',
    m.message,
  ].join('\n')
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((r) => r.length))
  const fence = '`'.repeat(longest + 1)
  return [
    `${fence}text`,
    text,
    fence,
    '',
    `<!-- inbox-data ${Buffer.from(JSON.stringify(m), 'utf8').toString('base64')} -->`,
  ].join('\n')
}

type Issue = {
  number: number
  title: string
  body: string | null
  state: 'open' | 'closed'
  created_at: string
  html_url: string
  pull_request?: unknown
}

function fromIssue(i: Issue): InboxMessage {
  let data: Partial<NewMessage & { receivedAt: string }> = {}
  const hit = i.body?.match(DATA)
  if (hit) {
    try {
      data = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'))
    } catch {
      /* fall back to the issue's own text below */
    }
  }
  return {
    id: String(i.number),
    ref: data.ref ?? '',
    name: data.name ?? i.title,
    email: data.email ?? '',
    topics: Array.isArray(data.topics) ? data.topics : [],
    budget: data.budget ?? null,
    message: data.message ?? (i.body ?? '').replace(DATA, '').trim(),
    receivedAt: data.receivedAt ?? i.created_at,
    done: i.state === 'closed',
    url: i.html_url,
  }
}

async function readLocal(): Promise<InboxMessage[]> {
  try {
    return JSON.parse(await readFile(LOCAL_FILE(), 'utf8')) as InboxMessage[]
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
}

async function writeLocal(list: InboxMessage[]) {
  await mkdir(path.dirname(LOCAL_FILE()), { recursive: true })
  await writeFile(LOCAL_FILE(), JSON.stringify(list, null, 2) + '\n')
}

/* Checked once per server instance. */
let privateRepo: Promise<boolean> | null = null
async function repoIsPrivate() {
  privateRepo ??= gh<{ private?: boolean }>('').then(
    (r) => {
      if (r.private !== true) console.error('[inbox] The repository is public, so the inbox is off. Make it private to keep messages.')
      return r.private === true
    },
    (e) => {
      privateRepo = null
      throw e
    },
  )
  return privateRepo
}

export async function addMessage(m: NewMessage): Promise<void> {
  const mode = storeMode()
  const receivedAt = new Date().toISOString()
  if (mode === 'github') {
    if (!(await repoIsPrivate())) throw new InboxNotConfigured()
    await gh('/issues', {
      method: 'POST',
      body: { title: `${m.name.replace(/[@#]/g, '')} (${m.ref})`, body: issueBody({ ...m, receivedAt }), labels: [LABEL] },
    })
    return
  }
  if (mode === 'local') {
    const list = await readLocal()
    list.unshift({ ...m, id: randomUUID(), receivedAt, done: false })
    await writeLocal(list)
    return
  }
  throw new InboxNotConfigured()
}

/** Newest first; the latest 100 in "github" mode. */
export async function listMessages(): Promise<InboxMessage[]> {
  const mode = storeMode()
  if (mode === 'github') {
    if (!(await repoIsPrivate())) throw new InboxNotConfigured()
    const issues = await gh<Issue[]>(`/issues?labels=${LABEL}&state=all&sort=created&direction=desc&per_page=100`)
    return issues.filter((i) => !i.pull_request).map(fromIssue)
  }
  if (mode === 'local') return readLocal()
  throw new InboxNotConfigured()
}

export async function setDone(id: string, done: boolean): Promise<void> {
  const mode = storeMode()
  if (mode === 'github') {
    if (!/^\d+$/.test(id)) throw new Error('bad id')
    await gh(`/issues/${id}`, {
      method: 'PATCH',
      body: { state: done ? 'closed' : 'open', state_reason: done ? 'completed' : 'reopened' },
    })
    return
  }
  if (mode === 'local') {
    const list = await readLocal()
    const hit = list.find((m) => m.id === id)
    if (!hit) throw new Error('not found')
    hit.done = done
    await writeLocal(list)
    return
  }
  throw new InboxNotConfigured()
}
