/*
 * Builds lib/skills-index.json: every skill, agent and command in claude-skills-universe, with its
 * path and the one-line description from its frontmatter. The MCP server (/api/mcp) searches this
 * index and fetches the full file from GitHub when asked, so file contents are always current;
 * only new or renamed files need this script run again.
 *
 *   git clone --filter=blob:none --no-checkout --depth 1 https://github.com/jahidhasa007/claude-skills-universe.git <dir>
 *   node scripts/build-skills-index.cjs <dir>
 *
 * The repo keeps the same file many times over: translations (docs/ja-JP, docs/zh-CN, ...), copies
 * for each coding agent (.cursor, .kiro, .gemini, ...) and test fixtures. Each name is kept once per
 * project, preferring the plainest path.
 */
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const dir = process.argv[2]
if (!dir) {
  console.error('Usage: node scripts/build-skills-index.cjs <path to a clone of claude-skills-universe>')
  process.exit(1)
}
const OUT = path.join(__dirname, '..', 'lib', 'skills-index.json')
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const SKIP = /(^|\/)(docs\/[a-z]{2}(-[A-Z]{2})?|tests?|fixtures?|node_modules|examples?|workspace)\//
const KINDS = {
  skill: (f) => f.endsWith('/SKILL.md') || f === 'SKILL.md',
  agent: (f) => /(^|\/)agents\/[^/]+\.md$/.test(f) && !/readme\.md$/i.test(f),
  command: (f) => /(^|\/)commands\/[^/]+\.md$/.test(f) && !/readme\.md$/i.test(f),
}

// The plainer the path, the better: no dot-folders, then fewer segments.
const score = (f) => f.split('/').filter((s) => s.startsWith('.')).length * 100 + f.split('/').length

function pick(files, kind) {
  const best = new Map()
  for (const f of files) {
    if (!KINDS[kind](f) || SKIP.test(f)) continue
    const project = f.split('/')[0]
    const name = kind === 'skill' ? path.posix.basename(path.posix.dirname(f)) : path.posix.basename(f, '.md').replace(/\.agent$/, '')
    const key = `${project}/${name}`
    const cur = best.get(key)
    if (!cur || score(f) < score(cur.path)) best.set(key, { name, project, path: f })
  }
  return [...best.values()]
}

function front(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const out = {}
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/)
      if (kv) out[kv[1].toLowerCase()] = kv[2].replace(/^["'>|-]+\s*|["']$/g, '').trim()
    }
  }
  if (!out.description) {
    // No frontmatter description: use the first plain paragraph line.
    const body = m ? text.slice(m[0].length) : text
    const line = body.split(/\r?\n/).find((l) => l.trim() && !/^[#>|<!`-]/.test(l.trim()))
    out.description = line ? line.trim() : ''
  }
  return out
}

const commit = git('rev-parse', 'HEAD').trim()
const all = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n').filter(Boolean)
const chosen = { skill: pick(all, 'skill'), agent: pick(all, 'agent'), command: pick(all, 'command') }
const files = Object.values(chosen).flat().map((x) => x.path)

// Fetch just these files' contents (the clone has no blobs yet).
// Paths go in on stdin: hundreds of them overflow a Windows command line.
execFileSync('git', ['-C', dir, 'sparse-checkout', 'set', '--no-cone', '--stdin'], { input: files.map((f) => `/${f}`).join('\n') })
git('checkout', '-q', 'HEAD')

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
const entry = ({ name, project, path: f }) => {
  let text = ''
  try {
    text = fs.readFileSync(path.join(dir, f), 'utf8')
  } catch {}
  const fm = front(text)
  return { n: fm.name && !/[{}]/.test(fm.name) ? fm.name : name, p: project, f, d: clip(fm.description || '', 280) }
}
const sort = (a, b) => a.p.localeCompare(b.p) || a.n.localeCompare(b.n)
const out = {
  repo: 'jahidhasa007/claude-skills-universe',
  commit,
  built: new Date().toISOString().slice(0, 10),
  skills: chosen.skill.map(entry).sort(sort),
  agents: chosen.agent.map(entry).sort(sort),
  commands: chosen.command.map(entry).sort(sort),
}
fs.writeFileSync(OUT, JSON.stringify(out))
const count = (list) =>
  Object.entries(list.reduce((m, x) => ((m[x.p] = (m[x.p] || 0) + 1), m), {}))
    .map(([p, n]) => `${p} ${n}`)
    .join(', ')
console.log(`skills ${out.skills.length}: ${count(out.skills)}`)
console.log(`agents ${out.agents.length}: ${count(out.agents)}`)
console.log(`commands ${out.commands.length}: ${count(out.commands)}`)
console.log(`-> ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB) at ${commit.slice(0, 7)}`)
