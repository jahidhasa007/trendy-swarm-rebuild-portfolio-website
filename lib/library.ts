import content from '@/content/library.json'
import type { Api } from '@/components/apis/api-directory'
import meta from '@/lib/public-apis-meta.json'
import type { Library, MySkill } from '@/lib/library-schema'
import { site } from '@/lib/site'

/*
 * The APIs and skills added from the admin panel, as the pages and the MCP server use them.
 * Server-only in practice: skill bodies are large, so client components get only what they show.
 */

const lib = content as Library

const catName = (slug: string) => meta.categories.find((c) => c.slug === slug)?.name ?? slug

/** My APIs in the same shape as the Public APIs list: name, link, description, auth, https, cors. */
export const MY_APIS = lib.apis.map((a) => ({
  cat: catName(a.category),
  slug: a.category,
  api: [a.name, a.url, a.description, a.auth, a.url.startsWith('https://') ? 1 : 0, a.cors] as Api,
}))

export const MY_SKILLS = lib.skills

/** The live site's address: NEXT_PUBLIC_SITE_URL, else Vercel's production domain. */
export const siteUrl = () =>
  (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
  ).replace(/\/$/, '')

/** Where a skill of mine can be read in full. */
export const mySkillPath = (slug: string) => `/skills/mine/${slug}`

/** Who "mine" is, for labels, like "YOU's own" (from site.handle). */
export const MINE_LABEL = `${site.handle}'s own`

/** The skill's file as an agent reads it: frontmatter first, added when the body has none. */
export function mySkillFile(s: MySkill) {
  const body = s.body.replace(/^\uFEFF/, '')
  if (/^---\r?\n/.test(body)) return body
  const desc = s.description.replace(/\s+/g, ' ').replace(/"/g, '\\"')
  return `---\nname: ${s.slug}\ndescription: "${desc}"\n---\n\n${body}\n`
}
