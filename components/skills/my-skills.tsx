import { ArrowUpRight, Bot, FileText, TerminalSquare } from 'lucide-react'
import { CopyCommand } from '@/components/portfolio/copy-command'
import { MY_SKILLS, mySkillPath, siteUrl } from '@/lib/library'
import { site } from '@/lib/site'

/*
 * The skills, agents and commands added from the admin panel, above the collection on /skills.
 * Renders nothing until there is at least one.
 */

const ICON = { skill: FileText, agent: Bot, command: TerminalSquare } as const
const KIND = { skill: 'skill', agent: 'agent', command: 'command' } as const

export function MySkills() {
  if (!MY_SKILLS.length) return null
  const base = siteUrl()
  const first = MY_SKILLS[0]
  return (
    <section aria-labelledby="my-skills" className="grid gap-8 lg:grid-cols-12">
      {/* min-w-0: the long curl command must not widen the column past the screen. */}
      <div className="min-w-0 lg:col-span-4">
        <h2 id="my-skills" className="font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.05]">
          Made by me. <span className="text-muted-foreground">Written for my own work.</span>
        </h2>
        <p className="mt-4 max-w-[42ch] text-muted-foreground">
          {MY_SKILLS.length === 1 ? 'A skill' : `${MY_SKILLS.length} skills`} I wrote myself. Open the file, save it into your
          project&apos;s skills folder, or load it through the MCP server below.
        </p>
        <div className="mt-6 max-w-md">
          <CopyCommand command={`curl -o SKILL.md ${base}${mySkillPath(first.slug)}`} />
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
        {MY_SKILLS.map((s) => {
          const Icon = ICON[s.kind]
          return (
            <li key={s.slug} className="min-w-0">
              <a
                href={mySkillPath(s.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="group/s flex h-full flex-col rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 transition-[border-color,background-color] duration-300 hover:border-primary/40 hover:bg-white/[0.04]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <p className="truncate font-mono text-[15px] font-medium transition-colors duration-300 group-hover/s:text-primary">{s.slug}</p>
                  </div>
                  <ArrowUpRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-300 group-hover/s:-translate-y-0.5 group-hover/s:translate-x-0.5 group-hover/s:text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 line-clamp-3 text-pretty text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                <p className="mt-auto pt-4 font-mono text-[11px] text-muted-foreground">
                  {KIND[s.kind]} · by {site.handle}
                </p>
                <span className="sr-only"> (opens the file in a new tab)</span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
