/*
 * Builds lib/public-apis.json from the Public APIs list inside claude-skills-universe
 * (public-apis/README.md). Run it again when the list changes:
 *   node scripts/build-public-apis.cjs
 * Writes the full list (lib/public-apis.json, for the /apis page) and its counts
 * (lib/public-apis-meta.json, for everywhere else). The sponsored block at the top of that README is skipped; only the community categories are kept.
 */
const fs = require('node:fs')
const path = require('node:path')

const SRC = 'https://raw.githubusercontent.com/jahidhasa007/claude-skills-universe/HEAD/public-apis/README.md'
const OUT = path.join(__dirname, '..', 'lib', 'public-apis.json')
// Just the counts, small enough for client components to import without pulling in the whole list.
const META = path.join(__dirname, '..', 'lib', 'public-apis-meta.json')

const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const clean = (s) => s.replace(/`/g, '').replace(/\s+/g, ' ').trim()

async function main() {
  const file = process.argv[2]
  const md = file ? fs.readFileSync(file, 'utf8') : await (await fetch(SRC)).text()
  const categories = []
  let cur = null
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^###\s+(.+?)\s*$/)
    if (h) {
      const name = h[1].trim()
      cur = /apilayer/i.test(name) ? null : { name, slug: slug(name), apis: [] }
      if (cur) categories.push(cur)
      continue
    }
    if (!cur || !line.startsWith('| [')) continue
    const cells = line.split('|').slice(1, -1).map((c) => c.trim())
    const m = cells[0].match(/^\[(.+?)\]\((\S+?)\)/)
    if (!m || cells.length < 5) continue
    const auth = clean(cells[2])
    cur.apis.push([clean(m[1]), m[2], clean(cells[1]), auth === 'No' ? '' : auth, cells[3] === 'Yes' ? 1 : 0, clean(cells[4])])
  }
  const kept = categories.filter((c) => c.apis.length)
  const total = kept.reduce((n, c) => n + c.apis.length, 0)
  if (total < 500) throw new Error(`Only ${total} APIs parsed; the list format may have changed.`)
  const out = {
    source: 'https://github.com/jahidhasa007/claude-skills-universe/tree/HEAD/public-apis',
    upstream: 'https://github.com/public-apis/public-apis',
    built: new Date().toISOString().slice(0, 10),
    total,
    categories: kept,
  }
  fs.writeFileSync(OUT, JSON.stringify(out))
  const meta = { built: out.built, total, categories: kept.map((c) => ({ name: c.name, slug: c.slug, count: c.apis.length })) }
  fs.writeFileSync(META, JSON.stringify(meta, null, 1) + '\n')
  console.log(`${total} APIs in ${kept.length} categories -> ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
