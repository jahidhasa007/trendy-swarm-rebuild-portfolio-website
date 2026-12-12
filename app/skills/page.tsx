import type { Metadata } from 'next'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { CopyCommand } from '@/components/portfolio/copy-command'
import { SiteNav } from '@/components/portfolio/site-nav'
import { McpConnect } from '@/components/mcp/mcp-connect'
import { MySkills } from '@/components/skills/my-skills'
import { SkillsLibrary } from '@/components/skills/skills-library'
import { GithubMark } from '@/components/ui/github-mark'
import { SkillsOrbit } from '@/components/visuals/skills-orbit'
import { ALL_PROJECTS, SKILLS_REPO } from '@/lib/skills-repo'
import { site } from '@/lib/site'

export const metadata: Metadata = {
  title: `Claude Skills Universe | ${site.handle}`,
  description:
    `400+ AI skills, 85+ agents, ${ALL_PROJECTS.length} open-source projects and a directory of free APIs for building with Claude, Codex and Cursor, collected by ${site.handle}. Browse, search and copy them here.`,
}

const QUICK_START = [
  { cmd: `git clone ${SKILLS_REPO.url}.git`, note: 'get the whole collection' },
  { cmd: `cd ${SKILLS_REPO.name}`, note: '' },
  { cmd: 'npm install', note: '3D and visual effects packages' },
  { cmd: 'cd ecc/', note: '328 skills, 72 agents' },
  { cmd: 'cd hallmark/', note: '50+ design themes' },
  { cmd: 'cd security-audit-skill/', note: '6-phase security workflow' },
  { cmd: 'cd public-apis/', note: 'free APIs, browsable at /apis' },
]

export default function SkillsPage() {
  return (
    <div className="relative overflow-x-clip">
      <SiteNav />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem] bg-[radial-gradient(55%_65%_at_78%_8%,color-mix(in_oklch,var(--primary)_16%,transparent),transparent_70%)]"
      />
      <main id="main" className="mx-auto max-w-7xl px-5 pb-24 pt-32 sm:pt-40 lg:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* min-w-0: the long clone command must not widen the column past the screen. */}
          <div className="min-w-0 lg:col-span-7">
            <p className="font-mono text-[13px] text-primary">&gt; library / claude skills universe</p>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.6rem,6vw,5.2rem)] font-bold leading-[0.98] tracking-[-0.02em]">
              The skills arsenal <span className="text-muted-foreground">for building with AI.</span>
            </h1>
            <p className="mt-6 max-w-[56ch] text-pretty text-lg leading-relaxed text-muted-foreground">{SKILLS_REPO.summary}</p>
            <div className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <CopyCommand command={`git clone ${SKILLS_REPO.url}.git`} />
              </div>
              <a
                href="#library"
                className="group/b flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-[filter] duration-300 hover:brightness-110"
              >
                Browse the shelves
                <ArrowDown className="size-4 transition-transform duration-300 group-hover/b:translate-y-0.5" aria-hidden="true" />
              </a>
            </div>
            {/* Each stat takes the width it needs, so long values like 2,600+ never run into the next one. */}
            <dl className="mt-10 grid grid-cols-3 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-9">
              {SKILLS_REPO.glance.map((g) => (
                <div key={g.label}>
                  <dt className="sr-only">{g.label}</dt>
                  <dd className="font-display text-2xl font-bold tabular-nums sm:text-3xl">{g.value}</dd>
                  <dd className="font-mono text-[11px] text-muted-foreground">{g.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="min-w-0 lg:col-span-5">
            <SkillsOrbit className="relative mx-auto aspect-square w-[70%] max-w-[30rem] sm:w-[78%] lg:w-full" />
          </div>
        </div>

        <div className="mt-20 empty:hidden">
          <MySkills />
        </div>

        <div className="mt-20">
          <SkillsLibrary />
        </div>

        <div className="mt-24">
          <McpConnect />
        </div>

        {/* Quick start */}
        <section aria-labelledby="quick-start" className="mt-24 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <h2 id="quick-start" className="font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.05]">
              Quick start. <span className="text-muted-foreground">Clone once, take what you need.</span>
            </h2>
            <p className="mt-4 max-w-[46ch] text-muted-foreground">
              Every project sits in its own folder. Point Claude Code, Codex or Cursor at the folder you want and its skills and
              agents come with it.
            </p>
          </div>
          <div className="glass-strong overflow-hidden rounded-3xl lg:col-span-7">
            <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-3">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-primary/80" />
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">terminal</span>
            </div>
            <ol className="space-y-2 p-5 font-mono text-[13px] sm:p-6">
              {QUICK_START.map((l) => (
                <li key={l.cmd} className="flex flex-wrap gap-x-3">
                  <span className="select-none text-primary" aria-hidden="true">
                    $
                  </span>
                  <code className="text-foreground/90">{l.cmd}</code>
                  {l.note && <span className="text-muted-foreground"># {l.note}</span>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <footer className="mt-24 flex flex-col items-start justify-between gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center">
          <p className="max-w-[62ch]">
            Collected by HeyShadow (Xay). Each project belongs to its authors and keeps its own license; the collection is{' '}
            {SKILLS_REPO.license}.
          </p>
          <div className="flex items-center gap-5">
            <a
              href={SKILLS_REPO.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-foreground transition-colors hover:text-primary"
            >
              <GithubMark className="size-4" />
              Repository
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a href="/" className="group/b flex items-center gap-2 text-foreground transition-colors hover:text-primary">
              <ArrowLeft className="size-4 transition-transform group-hover/b:-translate-x-0.5" aria-hidden="true" />
              Back to {site.handle}
            </a>
          </div>
        </footer>
      </main>
    </div>
  )
}
