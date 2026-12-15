import { z } from 'zod'

/*
 * Shape of content/site.json, the file the admin panel edits. Every save is checked against this
 * before it is committed, so a bad edit can never break the build or put an unsafe link on the site.
 */

/** The service icons the Services section knows how to draw. */
export const SERVICE_ICONS = ['globe', 'bag', 'cpu', 'bot', 'flask'] as const
/** The four agent phases the Lab terminal and agent core show, in order. */
export const LAB_PHASES = ['perceive', 'plan', 'act', 'reflect'] as const

const text = (max = 200) => z.string().trim().min(1, 'Required').max(max)
const optionalText = (max = 200) => z.string().trim().max(max)

/* Links people can click: web pages, email, phone, or an on-page anchor. No javascript: and the like. */
const href = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^(https?:\/\/|mailto:|tel:|#)/i.test(v), 'Must start with https://, mailto:, tel: or #')
/* An IANA time zone name the browser knows, like "Asia/Dhaka" or "UTC". */
const timeZone = z
  .string()
  .trim()
  .max(60)
  .refine((v) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: v })
      return true
    } catch {
      return false
    }
  }, 'A time zone like "Asia/Dhaka", "Europe/London" or "UTC"')
const webUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https?:\/\//i.test(v), 'Must start with https://')

/* Image paths: a file under /images, or an https URL. */
const imageSrc = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^\/images\/[\w./-]+$/.test(v) || /^https:\/\//i.test(v), 'Use a /images/... path or an https:// URL')
  .refine((v) => !v.includes('..'), 'Invalid path')

export const imageRefSchema = z.object({
  src: imageSrc.nullable(),
  alt: optionalText(200),
  hint: optionalText(120),
  fit: z.enum(['cover', 'contain']).optional(),
  position: z
    .string()
    .trim()
    .regex(/^\d{1,3}% \d{1,3}%$/, 'Like "50% 30%"')
    .optional(),
  bg: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{3,8}$/, 'A hex colour like #201914')
    .optional(),
})

export const siteSchema = z.object({
  handle: text(12),
  fullName: text(80),
  alias: text(40),
  headline: z.tuple([text(40), text(40)]),
  intro: text(400),
  roles: z.array(text(60)).min(1).max(8),
  email: z.email().max(200),
  location: text(80),
  /** For the local time shown beside the contact form. */
  timeZone,
  links: z.object({
    githubUser: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{1,39}$/, 'A GitHub username'),
    github: webUrl,
    skills: webUrl,
  }),
  available: z.boolean(),
  socials: z
    .array(z.object({ label: text(30), value: text(120), href }))
    .min(1)
    .max(8),
  /** Footer: "Designed & built by <label>", linking to href. */
  credit: z.object({ label: text(40), href: webUrl }),
  stats: z
    .array(z.object({ value: z.number().int().min(0).max(100000), suffix: optionalText(6), label: text(40) }))
    .length(3, 'Exactly 3 stats'),
  portrait: imageRefSchema,
  /** The card shown when the glass portrait is broken: a heading and a few short terms. */
  card: z.object({
    heading: text(80),
    terms: z
      .array(z.object({ term: text(24), body: text(140) }))
      .min(1)
      .max(6),
  }),
  workspace: imageRefSchema,
  bio: z.array(text(800)).min(1).max(6),
  philosophy: z.array(text(30)).min(1).max(6),
  philosophyBody: text(400),
  beyond: text(600),
  services: z
    .array(z.object({ title: text(60), body: text(300), icon: z.enum(SERVICE_ICONS) }))
    .min(1)
    .max(SERVICE_ICONS.length)
    .refine((list) => new Set(list.map((s) => s.icon)).size === list.length, 'Each service needs a different icon'),
  tech: z
    .array(
      z.object({
        name: text(40),
        icon: z
          .string()
          .trim()
          .regex(/^[a-z0-9.-]{1,40}$/, 'A simpleicons.org slug, like "nextdotjs"'),
      }),
    )
    .min(1)
    .max(30),
})

export const projectSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and dashes'),
  title: text(80),
  kind: text(60),
  description: text(600),
  highlights: z.array(text(80)).min(1).max(6),
  tech: z.array(text(40)).min(1).max(8),
  link: webUrl,
  image: imageRefSchema,
  callout: z.object({ label: text(30), value: text(60) }),
})

export const labSchema = z.object({
  title: text(24),
  kind: text(60),
  status: text(80),
  description: text(500),
  commands: z.object({
    status: z.array(text(120)).min(1).max(8),
    architecture: z
      .array(z.string().trim().max(160))
      .length(LAB_PHASES.length)
      .refine(
        (lines) => lines.every((l, i) => l.split('->')[0].trim() === LAB_PHASES[i]),
        `One line per phase, in order: ${LAB_PHASES.join(', ')}`,
      ),
    roadmap: z
      .array(
        z
          .string()
          .max(100)
          .regex(/^\[( |x)\] .+/, 'Starts with "[x] " (done) or "[ ] " (planned)'),
      )
      .min(1)
      .max(8),
    whoami: z.array(text(120)).min(1).max(6),
  }),
})

/* Side projects: for now only the game, which the Side projects section looks up by its slug. */
export const moreWorkSchema = z.object({
  slug: z.literal('games'),
  title: text(60),
  description: text(400),
  image: imageRefSchema,
  /** The look-and-feel preview beside the clip in the Side projects section. */
  preview: z.object({
    heading: text(60),
    body: text(300),
    status: text(30),
    goal: text(30),
    setting: text(30),
  }),
})

export const contentSchema = z
  .object({
    site: siteSchema,
    projects: z.array(projectSchema).min(1).max(12),
    lab: labSchema,
    moreWork: z.array(moreWorkSchema).min(1).max(1),
  })
  .refine((c) => new Set(c.projects.map((p) => p.slug)).size === c.projects.length, {
    message: 'Each project needs a different slug',
    path: ['projects'],
  })

export type ImageRef = z.infer<typeof imageRefSchema>
export type Project = z.infer<typeof projectSchema>
export type SiteContent = z.infer<typeof contentSchema>
