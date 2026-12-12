'use client'

import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Box,
  Brain,
  BriefcaseBusiness,
  Palette,
  Search,
  Webhook,
  Wrench,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { CopyCommand } from '@/components/portfolio/copy-command'
import { ProjectIcon } from '@/components/skills/project-icon'
import { projectCommand, projectId, projectUrl, REPO_SHELVES, type RepoProject, type RepoShelf } from '@/lib/skills-repo'
import { cn } from '@/lib/utils'

const ICONS: Record<RepoShelf['id'], typeof Brain> = {
  agents: Brain,
  design: Palette,
  dev: Wrench,
  business: BriefcaseBusiness,
  media: AudioLines,
  visual: Box,
  apis: Webhook,
}
/* Short names for the shelf filter, as the library's own nav names them. */
const SHORT: Record<RepoShelf['id'], string> = {
  agents: 'AI agents',
  design: 'Design',
  dev: 'Dev',
  business: 'Apps',
  media: 'Audio',
  visual: '3D',
  apis: 'APIs',
}
const nf = new Intl.NumberFormat('en-US')
const AGENTS_SHOWN = 8

function ProjectCard({ p, shelf, open, onToggle }: { p: RepoProject; shelf: RepoShelf; open: boolean; onToggle: () => void }) {
  const agents = p.agents ?? []
  const shown = open ? agents : agents.slice(0, AGENTS_SHOWN)
  return (
    <motion.article
      layout="position"
      id={projectId(p)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="glass-strong group/card flex min-w-0 scroll-mt-44 flex-col rounded-3xl p-5 target:ring-2 target:ring-primary/60 sm:p-6"
    >
      <div className="flex items-start gap-4">
        <ProjectIcon
          name={p.name}
          className="group-hover/card:-translate-y-0.5 group-hover/card:shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_14px_34px_-10px_var(--primary)]"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-bold leading-tight">{p.name}</h3>
          <a
            href={p.src === p.path ? projectUrl(p) : `https://github.com/${p.src}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-[11.5px] text-muted-foreground transition-colors hover:text-primary"
          >
            <span className="truncate">{p.src}</span>
            <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
            <span className="sr-only"> on GitHub (opens in a new tab)</span>
          </a>
        </div>
      </div>

      <p className="mt-4 text-pretty text-[14.5px] leading-relaxed text-muted-foreground">{p.blurb}</p>

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Facts">
        {p.stats.map((s, i) => (
          <li
            key={s}
            className={cn(
              'rounded-lg px-2.5 py-1 font-mono text-[11px]',
              i === 0 ? 'bg-primary/15 text-primary' : 'border border-white/[0.08] bg-white/[0.03] text-foreground/80',
            )}
          >
            {s}
          </li>
        ))}
        {p.files && (
          <li className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
            {nf.format(p.files)} files
          </li>
        )}
        {p.npm && (
          <li className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
            npm
          </li>
        )}
      </ul>

      {agents.length > 0 && (
        <div className="mt-5">
          <p className="font-mono text-[11px] text-muted-foreground">agents</p>
          <ul className="mt-2 flex flex-wrap gap-1">
            {shown.map((a) => (
              <li key={a} className="rounded-md bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-foreground/75">
                {a}
              </li>
            ))}
            {agents.length > AGENTS_SHOWN && (
              <li>
                <button
                  type="button"
                  onClick={onToggle}
                  aria-expanded={open}
                  className="rounded-md px-2 py-0.5 font-mono text-[11px] text-primary transition-colors hover:bg-primary/10"
                >
                  {open ? 'Show fewer' : `+${agents.length - AGENTS_SHOWN} more`}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}

      {p.page && (
        <div className="mt-auto pt-6">
          <Link
            href={p.page.href}
            className="group/page flex items-center justify-between rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-[filter] duration-300 hover:brightness-110 active:scale-[0.99]"
          >
            {p.page.label}
            <ArrowRight
              className="size-4 transition-transform duration-300 group-hover/page:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      )}

      <div className={cn('flex items-center gap-2', p.page ? 'pt-2' : 'mt-auto pt-6')}>
        <div className="min-w-0 flex-1">
          <CopyCommand command={projectCommand(p)} />
        </div>
        <a
          href={projectUrl(p)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${p.name} ${p.path ? 'folder' : 'project'} on GitHub (opens in a new tab)`}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-muted-foreground transition-colors duration-300 hover:border-primary/50 hover:text-primary"
        >
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </motion.article>
  )
}

type Filter = 'all' | RepoShelf['id']

/* The whole library, on one page: shelves to filter by, a search, and every project as a card. */
export function SkillsLibrary() {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [openAgents, setOpenAgents] = useState<Set<string>>(new Set())

  // A link like /skills#ecc should show that card even if a filter was set.
  useEffect(() => {
    const onHash = () => {
      if (!location.hash) return
      setFilter('all')
      setQuery('')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const shelves = useMemo(() => {
    const q = query.trim().toLowerCase()
    return REPO_SHELVES.filter((s) => filter === 'all' || s.id === filter)
      .map((s) => ({
        ...s,
        projects: s.projects.filter(
          (p) =>
            !q || [p.name, p.src, p.blurb, p.npm ?? '', ...p.stats, ...(p.agents ?? [])].some((t) => t.toLowerCase().includes(q)),
        ),
      }))
      .filter((s) => s.projects.length > 0)
  }, [filter, query])

  const total = shelves.reduce((n, s) => n + s.projects.length, 0)

  return (
    <div id="library">
      <div className="sticky top-24 z-30 -mx-2 px-2">
        <div className="glass-strong flex flex-col gap-2 rounded-2xl bg-background/85 p-2 backdrop-blur-xl lg:flex-row lg:items-center">
          <div
            role="radiogroup"
            aria-label="Shelf"
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] [scrollbar-width:none] lg:[mask-image:none] [&::-webkit-scrollbar]:hidden"
          >
            {(['all', ...REPO_SHELVES.map((s) => s.id)] as Filter[]).map((id) => {
              const shelf = REPO_SHELVES.find((s) => s.id === id)
              const Icon = shelf ? ICONS[shelf.id] : null
              const count = shelf ? shelf.projects.length : REPO_SHELVES.reduce((n, s) => n + s.projects.length, 0)
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={filter === id}
                  onClick={() => setFilter(id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] transition-colors duration-300',
                    filter === id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-white/[0.05] hover:text-foreground',
                  )}
                >
                  {Icon && <Icon className="size-3.5" aria-hidden="true" />}
                  {shelf ? SHORT[shelf.id] : 'All'}
                  <span className="font-mono text-[11px] tabular-nums opacity-70">{count}</span>
                </button>
              )
            })}
          </div>
          <label className="relative flex shrink-0 items-center lg:w-64">
            <span className="sr-only">Search skills, agents and projects</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills or agents"
              className="h-10 w-full rounded-xl bg-white/[0.04] pl-9 pr-9 text-sm text-foreground outline-none ring-1 ring-white/[0.06] transition-shadow placeholder:text-muted-foreground focus:ring-primary/60 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 grid size-7 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
        </div>
      </div>

      <p className="mt-6 font-mono text-[12px] text-muted-foreground" aria-live="polite">
        {total} {total === 1 ? 'project' : 'projects'}
        {query && ` matching “${query}”`}
      </p>

      {shelves.length === 0 ? (
        <div className="glass-strong mt-6 rounded-3xl px-6 py-16 text-center">
          <p className="font-display text-2xl font-bold">Nothing on the shelves for that.</p>
          <p className="mx-auto mt-2 max-w-[44ch] text-muted-foreground">
            Try a skill, an agent name such as “reviewer”, or a tool like “Three.js”.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
            className="mt-6 rounded-xl border border-white/10 px-4 py-2 text-sm transition-colors hover:border-primary/50"
          >
            Show the whole library
          </button>
        </div>
      ) : (
        shelves.map((shelf) => {
          const Icon = ICONS[shelf.id]
          return (
            <section key={shelf.id} aria-labelledby={`shelf-${shelf.id}`} className="mt-12 first-of-type:mt-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2
                  id={`shelf-${shelf.id}`}
                  className="flex items-center gap-3 font-display text-[clamp(1.6rem,3vw,2.2rem)] font-bold"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary" aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  {shelf.label}
                </h2>
                <p className="font-mono text-[12px] text-muted-foreground">{shelf.summary}</p>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {shelf.projects.map((p) => (
                    <ProjectCard
                      key={p.name}
                      p={p}
                      shelf={shelf}
                      open={openAgents.has(p.name)}
                      onToggle={() =>
                        setOpenAgents((prev) => {
                          const next = new Set(prev)
                          if (next.has(p.name)) next.delete(p.name)
                          else next.add(p.name)
                          return next
                        })
                      }
                    />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}
