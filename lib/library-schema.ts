import { z } from 'zod'
import meta from '@/lib/public-apis-meta.json'

/*
 * content/library.json: the APIs and skills added from the admin panel (/admin → My APIs, My
 * skills). They show on /apis and /skills and in the MCP server next to the collection. Every save
 * is checked against this schema before it is committed.
 */

export const API_CATEGORY_OPTIONS = meta.categories.map((c) => ({ value: c.slug, label: c.name }))
const CATEGORY_SLUGS = new Set(meta.categories.map((c) => c.slug))

export const API_AUTHS = ['', 'apiKey', 'OAuth'] as const
export const API_CORS = ['Yes', 'No', 'Unknown'] as const
export const SKILL_KINDS = ['skill', 'agent', 'command'] as const

const text = (max: number) => z.string().trim().min(1, 'Required').max(max, `At most ${max} characters`)
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/

export const myApiSchema = z.object({
  name: text(80),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => {
      try {
        const u = new URL(v)
        return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.')
      } catch {
        return false
      }
    }, 'A full link to the docs, starting with https://'),
  description: text(200),
  category: z.string().refine((v) => CATEGORY_SLUGS.has(v), 'Pick a category'),
  auth: z.enum(API_AUTHS),
  cors: z.enum(API_CORS),
})

export const mySkillSchema = z.object({
  slug: z.string().regex(SLUG, 'lowercase letters, numbers and dashes, like "my-skill"'),
  kind: z.enum(SKILL_KINDS),
  description: text(400),
  /** The whole SKILL.md (or agent / command markdown), frontmatter optional. */
  body: text(60_000),
})

export const librarySchema = z
  .object({
    apis: z.array(myApiSchema).max(300),
    skills: z.array(mySkillSchema).max(60),
  })
  .superRefine((lib, ctx) => {
    const seen = new Set<string>()
    lib.skills.forEach((s, i) => {
      if (seen.has(s.slug)) ctx.addIssue({ code: 'custom', path: ['skills', i, 'slug'], message: 'Two skills have this name' })
      seen.add(s.slug)
    })
    const urls = new Set<string>()
    lib.apis.forEach((a, i) => {
      const u = a.url.trim().toLowerCase()
      if (urls.has(u)) ctx.addIssue({ code: 'custom', path: ['apis', i, 'url'], message: 'This API is in the list twice' })
      urls.add(u)
    })
  })

export type MyApi = z.infer<typeof myApiSchema>
export type MySkill = z.infer<typeof mySkillSchema>
export type Library = z.infer<typeof librarySchema>
