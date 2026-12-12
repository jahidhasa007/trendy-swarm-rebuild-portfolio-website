import content from '@/content/site.json'
import type { ImageRef, Project, SiteContent } from '@/lib/content-schema'

/*
 * Everything personal lives in content/site.json: change it there, or log in to /admin and edit it
 * in the browser. Every save in the admin panel is checked against lib/content-schema.ts first.
 *
 * Image slots: put files in /public/images and set their `src` paths. A slot left as null shows a
 * designed, animated stand-in visual instead.
 */

export type { ImageRef, Project }

const data = content as SiteContent

export const site = data.site
export const projects: Project[] = data.projects
export const lab = data.lab as SiteContent['lab'] & { commands: Record<string, string[]> }
export const moreWork = data.moreWork
