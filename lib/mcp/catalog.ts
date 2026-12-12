import apiData from '@/lib/public-apis.json'
import { MINE_LABEL, MY_APIS, MY_SKILLS, mySkillFile, mySkillPath, siteUrl } from '@/lib/library'
import index from '@/lib/skills-index.json'
import { ALL_PROJECTS, REPO_SHELVES, SKILLS_REPO, projectCommand, projectUrl, sourceUrl } from '@/lib/skills-repo'

/*
 * What the MCP server (/api/mcp) searches: the skills, agents and commands in claude-skills-universe
 * (lib/skills-index.json), its projects (lib/skills-repo.ts) and the Public APIs list
 * (lib/public-apis.json). Full files are fetched from GitHub on request, only for paths that are in
 * the index, so the server never fetches an address a caller made up.
 *
 * My own skills and APIs (content/library.json, edited in /admin) come first, under the project
 * "mine"; their files are served from this site, not GitHub.
 */

export type Kind = 'skill' | 'agent' | 'command'
type Entry = { n: string; p: string; f: string; d: string }
export type Item = Entry & { kind: Kind }
type Api = [string, string, string, string, number, string]

const REPO = index.repo
const RAW = `https://raw.githubusercontent.com/${REPO}/HEAD/`
const BLOB = `https://github.com/${REPO}/blob/HEAD/`

/** The project name of skills added from the admin panel. */
export const MINE = 'mine'
const MINE_SKILLS = new Map(MY_SKILLS.map((s) => [`${MINE}/${s.slug}`, s]))

export const ITEMS: Item[] = [
  ...MY_SKILLS.map((s) => ({ n: s.slug, p: MINE, f: `${MINE}/${s.slug}`, d: s.description, kind: s.kind })),
  ...index.skills.map((e) => ({ ...e, kind: 'skill' as const })),
  ...index.agents.map((e) => ({ ...e, kind: 'agent' as const })),
  ...index.commands.map((e) => ({ ...e, kind: 'command' as const })),
]
export const INDEX_INFO = { commit: index.commit, built: index.built }

const API_CATS = (apiData as unknown as { categories: { name: string; slug: string; apis: Api[] }[] }).categories
const MINE_URLS = new Set(MY_APIS.map((m) => m.api[1]))
export const API_ROWS = [
  ...MY_APIS.map((m) => ({ cat: m.cat, slug: m.slug, a: m.api as Api, mine: true })),
  ...API_CATS.flatMap((c) => c.apis.filter((a) => !MINE_URLS.has(a[1])).map((a) => ({ cat: c.name, slug: c.slug, a, mine: false }))),
]
export const API_CATEGORIES = API_CATS.map((c) => ({ name: c.name, slug: c.slug, count: API_ROWS.filter((r) => r.slug === c.slug).length }))
export const MY_COUNTS = { skills: MY_SKILLS.length, apis: MY_APIS.length, label: MINE_LABEL }

/** The catalogue project a repo folder belongs to (by its folder, e.g. "ecc" or "skills/unslop"). */
export function projectOf(folder: string) {
  return ALL_PROJECTS.find((p) => p.path === folder || p.path?.split('/')[0] === folder)
}
/** The project's display name for a folder, "mine" included. */
export const projectName = (folder: string) => (folder === MINE ? MINE_LABEL : projectOf(folder)?.name)

export const fileUrl = (path: string) => (MINE_SKILLS.has(path) ? siteUrl() + mySkillPath(path.slice(MINE.length + 1)) : BLOB + path)

/** The full file of an index entry: mine from this site's content, the rest from the repository. */
export async function readItem(item: Item) {
  const own = MINE_SKILLS.get(item.f)
  return own ? mySkillFile(own) : fetchRepoFile(item.f)
}

const norm = (s: string) => s.toLowerCase().replace(/[_\s]+/g, '-')
const words = (q: string) => norm(q).split(/[-\s,]+/).filter(Boolean)

/*
 * Every word of the query must appear in the name, project or description. A word in the name
 * counts most, an exact name most of all.
 */
function rank(q: string, name: string, extra: string, desc: string) {
  const ws = words(q)
  if (!ws.length) return 1
  const n = norm(name)
  const e = norm(extra)
  const d = desc.toLowerCase()
  let score = n === norm(q) ? 200 : 0
  for (const w of ws) {
    if (n === w) score += 60
    else if (n.includes(w)) score += 25
    else if (e.includes(w)) score += 8
    else if (d.includes(w)) score += 4
    else return 0
  }
  return score
}

export function searchItems(query: string, opts: { kind?: Kind; project?: string }) {
  const proj = opts.project ? norm(opts.project) : ''
  return ITEMS.filter((i) => (!opts.kind || i.kind === opts.kind) && (!proj || norm(i.p).includes(proj) || norm(projectName(i.p) ?? '').includes(proj)))
    .map((i) => ({ i, s: rank(query, i.n, `${i.p} ${projectName(i.p) ?? ''}`, i.d) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i.n.localeCompare(b.i.n))
    .map((x) => x.i)
}

export function findItems(name: string, opts: { kind?: Kind; project?: string }) {
  const n = norm(name)
  const exact = ITEMS.filter((i) => norm(i.n) === n || norm(i.f.split('/').at(-2) ?? '') === n || norm(i.f.split('/').at(-1)?.replace(/\.md$/, '') ?? '') === n)
  const pool = exact.length ? exact : searchItems(name, opts).slice(0, 5)
  return pool.filter((i) => (!opts.kind || i.kind === opts.kind) && (!opts.project || norm(i.p).includes(norm(opts.project)) || norm(projectName(i.p) ?? '').includes(norm(opts.project))))
}

/** A file from the repo, cached for a day. Only ever called with paths from the index or catalogue. */
export async function fetchRepoFile(path: string, max = 60_000) {
  const res = await fetch(RAW + path.split('/').map(encodeURIComponent).join('/'), { next: { revalidate: 86_400 } })
  if (!res.ok) throw new Error(`GitHub returned ${res.status} for ${path}`)
  const text = await res.text()
  return text.length > max ? `${text.slice(0, max)}\n\n… (cut at ${max.toLocaleString('en-US')} characters; full file: ${fileUrl(path)})` : text
}

/** The exact index entry for a file path, so a caller can pick one of several same-named items. */
export function itemAt(path: string) {
  const want = path.trim().replace(/^\/+/, '').toLowerCase()
  return ITEMS.find((i) => i.f.toLowerCase() === want)
}

/** The API category a name or slug means, or null when nothing fits. */
export function apiCategory(q: string) {
  const c = norm(q)
  return API_CATEGORIES.find((x) => x.slug === c || norm(x.name) === c) ?? API_CATEGORIES.find((x) => norm(x.name).includes(c) || x.slug.includes(c)) ?? null
}

export function searchApis(q: { query?: string; category?: string; auth?: string; httpsOnly?: boolean; corsOnly?: boolean }) {
  const cat = q.category ? (apiCategory(q.category)?.slug ?? '\u0000') : ''
  return API_ROWS.filter(({ slug, a }) => {
    if (cat && slug !== cat) return false
    if (q.auth === 'none' && a[3] !== '') return false
    if (q.auth && q.auth !== 'none' && q.auth !== 'any' && a[3].toLowerCase() !== q.auth.toLowerCase()) return false
    if (q.httpsOnly && !a[4]) return false
    if (q.corsOnly && a[5] !== 'Yes') return false
    return true
  })
    .map((r) => ({ r, s: q.query ? rank(q.query, r.a[0], r.cat, r.a[2]) : 1 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.r)
}

export const apiLine = ({ cat, a, mine }: (typeof API_ROWS)[number]) =>
  `- **${a[0]}** (${cat}${mine ? `, ${MINE_LABEL}` : ''}): ${a[2]}\n  ${a[1]} · auth: ${a[3] || 'none'} · HTTPS: ${a[4] ? 'yes' : 'no'} · CORS: ${a[5].toLowerCase()}`

export const itemLine = (i: Item) => `- **${i.n}** [${i.kind}] · ${projectName(i.p) ?? i.p}: ${i.d}\n  \`${i.f}\``

export function projectBlock(p: (typeof ALL_PROJECTS)[number]) {
  const counts = (['skill', 'agent', 'command'] as const)
    .map((k) => [k, ITEMS.filter((i) => i.kind === k && projectOf(i.p)?.name === p.name).length] as const)
    .filter(([, n]) => n)
    .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
    .join(', ')
  return [
    `### ${p.name}`,
    p.blurb,
    `- shelf: ${REPO_SHELVES.find((s) => s.id === p.shelf)?.label}`,
    `- facts: ${p.stats.join(', ')}${p.files ? `, ${p.files.toLocaleString('en-US')} files` : ''}`,
    counts && `- indexed here: ${counts}`,
    `- source: ${sourceUrl(p)}`,
    `- in the collection: ${projectUrl(p)}`,
    `- get it: \`${projectCommand(p)}\``,
    p.agents?.length ? `- agents: ${p.agents.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export const COLLECTION = SKILLS_REPO
