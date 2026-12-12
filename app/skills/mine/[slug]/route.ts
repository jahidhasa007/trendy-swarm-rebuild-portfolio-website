import { MY_SKILLS, mySkillFile } from '@/lib/library'

/* /skills/mine/<name>: one of my own skills (added in /admin → My skills) as a plain Markdown file. */

export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return MY_SKILLS.map((s) => ({ slug: s.slug }))
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const skill = MY_SKILLS.find((s) => s.slug === slug)
  if (!skill) return new Response('Not found', { status: 404 })
  return new Response(mySkillFile(skill), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `inline; filename="${skill.kind === 'skill' ? 'SKILL' : skill.slug}.md"`,
    },
  })
}
