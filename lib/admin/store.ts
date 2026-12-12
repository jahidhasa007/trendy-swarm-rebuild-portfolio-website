import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import bundledLibrary from '@/content/library.json'
import bundled from '@/content/site.json'
import type { SiteContent } from '@/lib/content-schema'
import type { Library } from '@/lib/library-schema'

/*
 * Where the admin panel reads and saves content. Server-only.
 *
 * - "github": GITHUB_TOKEN is set. Reads the latest content/site.json from the repo and saves by
 *   committing the JSON plus any uploaded images in one commit; Vercel then redeploys.
 * - "local":  development without a token. Reads and writes the files in this checkout.
 * - "none":   production without a token. The panel can show content but not save.
 *
 * The same goes for content/library.json (my APIs and skills); one save can commit both.
 *
 * `version` is the git blob sha of a content file when it was loaded. A save carries it back and
 * is refused if the file changed in between, so two open editors can't overwrite each other.
 */

export const CONTENT_PATH = 'content/site.json'
/** My APIs and skills (lib/library-schema.ts), saved alongside the site content. */
export const LIBRARY_PATH = 'content/library.json'
export type StoreMode = 'github' | 'local' | 'none'

export class ConflictError extends Error {}

export type Upload = { path: string; data: Buffer }

export function storeMode(): StoreMode {
  if (process.env.GITHUB_TOKEN && repo()) return 'github'
  if (process.env.NODE_ENV === 'development') return 'local'
  return 'none'
}

/* "owner/name". On Vercel the linked repository is used when GITHUB_REPO is not set. */
const repo = () => {
  if (process.env.GITHUB_REPO) return process.env.GITHUB_REPO
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: slug } = process.env
  return owner && slug ? `${owner}/${slug}` : ''
}
const branch = () => process.env.GITHUB_BRANCH || 'main'

/** Same id git gives a file, so local and GitHub versions compare the same way. */
function blobSha(text: string) {
  const body = Buffer.from(text, 'utf8')
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

/** GITHUB_API_URL is only for tests against a stand-in server. */
const api = () => process.env.GITHUB_API_URL || 'https://api.github.com'

export async function gh<T>(route: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`${api()}/repos/${repo()}${route}`, {
    method: init?.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'portfolio-admin',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    const err = new Error(`GitHub ${init?.method ?? 'GET'} ${route} failed: ${res.status} ${detail.slice(0, 200)}`)
    ;(err as Error & { status?: number }).status = res.status
    throw err
  }
  return (await res.json()) as T
}

/** Reads one content file from wherever this mode keeps it. */
async function loadDoc<T>(file: string, fallback: T): Promise<{ data: T; version: string | null }> {
  const mode = storeMode()
  if (mode === 'github') {
    const f = await gh<{ content: string; sha: string }>(`/contents/${file}?ref=${encodeURIComponent(branch())}`)
    return { data: JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')) as T, version: f.sha }
  }
  if (mode === 'local') {
    const text = await readFile(path.join(process.cwd(), file), 'utf8')
    return { data: JSON.parse(text) as T, version: blobSha(text) }
  }
  return { data: fallback, version: null }
}

export async function loadContent(): Promise<{ content: SiteContent; version: string | null; mode: StoreMode }> {
  const { data, version } = await loadDoc<SiteContent>(CONTENT_PATH, bundled as SiteContent)
  return { content: data, version, mode: storeMode() }
}

export async function loadLibrary(): Promise<{ library: Library; version: string | null }> {
  const { data, version } = await loadDoc<Library>(LIBRARY_PATH, bundledLibrary as Library)
  return { library: data, version }
}

/** A content file to save: its new value and the version it was loaded at. */
export type DocChange = { path: typeof CONTENT_PATH | typeof LIBRARY_PATH; value: unknown; base: string }

/**
 * Saves the changed content files and uploads together: in GitHub mode as one commit. Refused with
 * ConflictError when any of the files changed since it was loaded. Returns each file's new version.
 */
export async function saveDocs(changes: DocChange[], uploads: Upload[]): Promise<{ versions: Record<string, string>; commitUrl?: string }> {
  const files = changes.map((c) => ({ ...c, text: JSON.stringify(c.value, null, 2) + '\n' }))
  const mode = storeMode()

  if (mode === 'local') {
    for (const f of files) {
      if (blobSha(await readFile(path.join(process.cwd(), f.path), 'utf8')) !== f.base) throw new ConflictError()
    }
    for (const u of uploads) {
      const dest = path.join(process.cwd(), u.path)
      await mkdir(path.dirname(dest), { recursive: true })
      await writeFile(dest, u.data)
    }
    for (const f of files) await writeFile(path.join(process.cwd(), f.path), f.text)
    return { versions: Object.fromEntries(files.map((f) => [f.path, blobSha(f.text)])) }
  }

  if (mode !== 'github') throw new Error('Saving is not set up: add GITHUB_TOKEN.')

  const ref = await gh<{ object: { sha: string } }>(`/git/ref/heads/${encodeURIComponent(branch())}`)
  const head = ref.object.sha
  for (const f of files) {
    const current = await gh<{ sha: string }>(`/contents/${f.path}?ref=${head}`)
    if (current.sha !== f.base) throw new ConflictError()
  }
  const parent = await gh<{ tree: { sha: string } }>(`/git/commits/${head}`)

  const entries = []
  for (const u of uploads) {
    const blob = await gh<{ sha: string }>('/git/blobs', {
      method: 'POST',
      body: { content: u.data.toString('base64'), encoding: 'base64' },
    })
    entries.push({ path: u.path, mode: '100644', type: 'blob', sha: blob.sha })
  }
  const versions: Record<string, string> = {}
  for (const f of files) {
    const blob = await gh<{ sha: string }>('/git/blobs', { method: 'POST', body: { content: f.text, encoding: 'utf-8' } })
    entries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha })
    versions[f.path] = blob.sha
  }

  const tree = await gh<{ sha: string }>('/git/trees', {
    method: 'POST',
    body: { base_tree: parent.tree.sha, tree: entries },
  })
  const what = [
    files.some((f) => f.path === CONTENT_PATH) && 'site content',
    files.some((f) => f.path === LIBRARY_PATH) && 'my APIs and skills',
  ]
    .filter(Boolean)
    .join(' and ')
  const images = uploads.length ? ` and ${uploads.length} image${uploads.length > 1 ? 's' : ''}` : ''
  const commit = await gh<{ sha: string; html_url: string }>('/git/commits', {
    method: 'POST',
    body: { message: `Update ${what || 'images'}${images} from the admin panel`, tree: tree.sha, parents: [head] },
  })
  try {
    await gh(`/git/refs/heads/${encodeURIComponent(branch())}`, { method: 'PATCH', body: { sha: commit.sha } })
  } catch (e) {
    // Someone pushed in the meantime: the branch can't fast-forward to our commit.
    if ((e as { status?: number }).status === 422) throw new ConflictError()
    throw e
  }
  return { versions, commitUrl: commit.html_url }
}
