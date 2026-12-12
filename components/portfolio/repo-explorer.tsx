'use client'

import { ArrowRight, ArrowUpRight, AudioLines, Box, Brain, BriefcaseBusiness, Folder, FolderOpen, Package, Palette, Webhook, Wrench } from 'lucide-react'
import Link from 'next/link'
import { ProjectIcon } from '@/components/skills/project-icon'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { projectId, projectUrl, REPO_SHELVES, type RepoShelf, SKILLS_REPO } from '@/lib/skills-repo'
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

const FLAT = REPO_SHELVES.flatMap((shelf) => shelf.projects.map((p) => ({ ...p, shelf })))
const MAX_FILES = Math.max(...FLAT.map((p) => p.files ?? 0))
const nf = new Intl.NumberFormat('en-US')
const CELLS = 48

/* A dot meter for project size, on a log scale so a 200-file skill and a 27,000-file app both read. */
function SizeMeter({ files }: { files?: number }) {
  const lit = files ? Math.max(2, Math.round((Math.log10(files) / Math.log10(MAX_FILES)) * CELLS)) : 0
  return (
    <div>
      <div aria-hidden="true" className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
        {Array.from({ length: CELLS }, (_, i) => (
          <span
            key={i}
            className={cn(
              'aspect-square rounded-[3px] transition-colors duration-500',
              i < lit ? 'bg-primary' : 'bg-white/[0.06]',
              i < lit && i >= lit - 3 && 'shadow-[0_0_8px_var(--primary)]',
            )}
            style={{ transitionDelay: `${i * 8}ms` }}
          />
        ))}
      </div>
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
        {files ? `${nf.format(files)} files` : 'size not listed'}
      </p>
    </div>
  )
}

/*
 * The repo as a file tree: pick a folder to read what is in it. It steps through the folders on its
 * own while on screen, until the visitor picks one; reduced motion keeps it still.
 */
export function RepoExplorer() {
  const [index, setIndex] = useState(0)
  const [auto, setAuto] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const treeRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const current = FLAT[index]
  const Icon = ICONS[current.shelf.id]

  useEffect(() => {
    if (!auto || reduce) return
    const el = rootRef.current
    if (!el) return
    let timer: ReturnType<typeof setInterval> | null = null
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !timer) timer = setInterval(() => setIndex((i) => (i + 1) % FLAT.length), 3800)
      if (!entry.isIntersecting && timer) {
        clearInterval(timer)
        timer = null
      }
    })
    io.observe(el)
    return () => {
      io.disconnect()
      if (timer) clearInterval(timer)
    }
  }, [auto, reduce])

  // Keep the chosen folder in view inside its own scroll box, without moving the page.
  useEffect(() => {
    for (const box of [treeRef.current, chipsRef.current]) {
      if (!box || box.offsetParent === null) continue
      const el = box.querySelector<HTMLElement>(`[data-i="${index}"]`)
      if (!el) continue
      const b = box.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const behavior = reduce ? 'instant' : 'smooth'
      if (box === treeRef.current && (r.top < b.top + 40 || r.bottom > b.bottom - 40))
        box.scrollTo({ top: box.scrollTop + r.top - b.top - b.height / 2 + r.height / 2, behavior })
      if (box === chipsRef.current && (r.left < b.left || r.right > b.right - 32))
        box.scrollTo({ left: box.scrollLeft + r.left - b.left - 12, behavior })
    }
  }, [index, reduce])

  const pick = (i: number) => {
    setAuto(false)
    setIndex(i)
  }

  const offsets = useMemo(() => {
    let n = 0
    return REPO_SHELVES.map((s) => {
      const start = n
      n += s.projects.length
      return start
    })
  }, [])

  const label = (p: { path?: string; npm?: string }) => p.path ?? p.npm ?? ''

  return (
    <div ref={rootRef} className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      {/* Tree (desktop) */}
      <div ref={treeRef} data-swarm-dock className="hidden max-h-[34rem] overflow-y-auto border-r border-white/[0.06] py-4 pl-4 pr-2 [scrollbar-width:thin] lg:block">
        <p className="px-3 pb-2 font-mono text-[12px] text-foreground/80">
          <FolderOpen className="mr-1.5 inline size-3.5 -translate-y-px text-primary" aria-hidden="true" />
          {SKILLS_REPO.name}/
        </p>
        <div role="group" aria-label="Folders in the repository">
          {REPO_SHELVES.map((shelf, si) => {
            const ShelfIcon = ICONS[shelf.id]
            return (
              <div key={shelf.id} className="mt-1.5">
                <p className="flex items-center gap-2 px-3 py-1 font-mono text-[11px] text-muted-foreground">
                  <span className="text-white/20" aria-hidden="true">
                    {si === REPO_SHELVES.length - 1 ? '└─' : '├─'}
                  </span>
                  <ShelfIcon className="size-3.5" aria-hidden="true" />
                  {shelf.label}
                </p>
                {shelf.projects.map((p, pi) => {
                  const i = offsets[si] + pi
                  const on = i === index
                  return (
                    <button
                      key={p.name}
                      type="button"
                      aria-pressed={on}
                      data-i={i}
                      onClick={() => pick(i)}
                      className={cn(
                        'relative flex w-full items-center gap-2 rounded-lg py-1.5 pl-3 pr-3 text-left font-mono text-[12.5px] transition-colors duration-300',
                        on ? 'text-foreground' : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground',
                      )}
                    >
                      {on && (
                        <motion.span
                          layoutId="repo-tree-on"
                          className="absolute inset-0 -z-0 rounded-lg bg-primary/[0.12] ring-1 ring-primary/30"
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        />
                      )}
                      <span className="relative text-white/20" aria-hidden="true">
                        {si === REPO_SHELVES.length - 1 ? '  ' : '│ '}
                        {pi === shelf.projects.length - 1 ? '└─' : '├─'}
                      </span>
                      {p.npm ? (
                        <Package className={cn('relative size-3.5 shrink-0', on ? 'text-primary' : 'text-white/30')} aria-hidden="true" />
                      ) : (
                        <Folder className={cn('relative size-3.5 shrink-0', on ? 'text-primary' : 'text-white/30')} aria-hidden="true" />
                      )}
                      <span className="relative truncate">{p.path ? `${p.path}/` : p.npm}</span>
                      <span className="relative ml-auto hidden truncate pl-3 text-[11px] text-muted-foreground/80 xl:inline">
                        {p.note}
                      </span>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {/* Folder chips (phones and tablets) */}
      <div ref={chipsRef} data-swarm-dock className="flex gap-1.5 overflow-x-auto border-b border-white/[0.06] p-3 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
        {FLAT.map((p, i) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={i === index}
            data-i={i}
            onClick={() => pick(i)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[12px] transition-colors duration-300',
              i === index ? 'bg-primary/15 text-foreground ring-1 ring-primary/30' : 'text-muted-foreground',
            )}
          >
            <Folder className={cn('size-3', i === index ? 'text-primary' : 'text-white/30')} aria-hidden="true" />
            {label(p)}
          </button>
        ))}
      </div>

      {/* Detail */}
      <div className="relative flex min-h-[25rem] flex-col p-6 sm:p-8" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.name}
            initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-1 flex-col"
          >
            <p className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <Icon className="size-3.5 text-primary" aria-hidden="true" />
              {current.shelf.label}
              {current.src !== current.path && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate">from {current.src}</span>
                </>
              )}
            </p>
            <div className="mt-4 flex items-center gap-4">
              <ProjectIcon name={current.name} className="size-14" />
              <h4 className="min-w-0 break-all font-mono text-[clamp(1.5rem,3vw,2.2rem)] font-semibold leading-tight tracking-tight">
                {label(current)}
                {current.path && <span className="text-primary">/</span>}
              </h4>
            </div>
            <p className="mt-4 max-w-[46ch] text-pretty leading-relaxed text-muted-foreground">{current.blurb}</p>
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {current.stats.map((s) => (
                <li key={s} className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11.5px] text-foreground/85">
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-col gap-5 pt-8 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full max-w-[17rem]">
                <SizeMeter files={current.files} />
              </div>
              <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
                <a
                  href={projectUrl(current)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${current.name} on GitHub (opens in a new tab)`}
                  className="grid size-10 place-items-center rounded-xl border border-white/10 text-muted-foreground transition-colors duration-300 hover:border-primary/50 hover:text-primary"
                >
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
                <Link
                  href={current.page?.href ?? `/skills#${projectId(current)}`}
                  className="group/open flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-[filter] duration-300 hover:brightness-110"
                >
                  {current.page ? 'Browse APIs' : 'Open in library'}
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover/open:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Progress of the auto tour */}
        <div aria-hidden="true" className="mt-6 flex gap-1">
          {FLAT.map((p, i) => (
            <span key={p.name} className={cn('h-0.5 flex-1 rounded-full transition-colors duration-500', i === index ? 'bg-primary' : i < index ? 'bg-primary/30' : 'bg-white/[0.07]')} />
          ))}
        </div>
      </div>
    </div>
  )
}
