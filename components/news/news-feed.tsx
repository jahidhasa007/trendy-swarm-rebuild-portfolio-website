'use client'

import { ArrowUpRight, Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { GithubMark } from '@/components/ui/github-mark'
import type { NewsItem, SourceKind, SourceStatus } from '@/lib/news'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'

/* Dates render in UTC on the server and on first paint, so both agree; after mount they turn relative. */
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayKey = (iso: string) => iso.slice(0, 10)

function useNow() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const now = useNow()
  const d = new Date(iso)
  let label = shortFmt.format(d)
  if (now !== null) {
    const m = Math.max(0, Math.round((now - +d) / 60_000))
    if (m < 1) label = 'just now'
    else if (m < 60) label = `${m}m ago`
    else if (m < 60 * 24) label = `${Math.round(m / 60)}h ago`
    else if (m < 60 * 24 * 7) label = `${Math.round(m / 1440)}d ago`
  }
  return (
    <time dateTime={iso} className={className} title={d.toUTCString()}>
      {label}
    </time>
  )
}

/* A designed stand-in when a story has no picture (or its picture fails): the source's monogram on a field of dots. */
export function SourceTile({ source, className, big }: { source?: SourceStatus; className?: string; big?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative isolate grid place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_80%_0%,color-mix(in_oklch,var(--primary)_28%,transparent),transparent_60%),radial-gradient(90%_80%_at_0%_100%,color-mix(in_oklch,var(--primary)_12%,transparent),transparent_70%)]',
        className,
      )}
    >
      <div className="absolute inset-0 -z-10 opacity-40 [background-image:radial-gradient(color-mix(in_oklch,var(--foreground)_35%,transparent)_1px,transparent_1.2px)] [background-size:12px_12px] [mask-image:radial-gradient(closest-side,black,transparent)]" />
      <span className={cn('font-display font-bold tracking-tight text-foreground/85', big ? 'text-6xl' : 'text-2xl')}>
        {source?.short ?? 'AI'}
      </span>
    </div>
  )
}

export function Thumb({
  item,
  source,
  className,
  big,
}: {
  item: NewsItem
  source?: SourceStatus
  className?: string
  big?: boolean
}) {
  const [failed, setFailed] = useState(false)
  if (!item.image || failed) return <SourceTile source={source} className={className} big={big} />
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={item.image}
      alt=""
      loading={big ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)]', className)}
    />
  )
}

function Badge({ source }: { source?: SourceStatus }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] font-mono text-[11px] font-medium text-foreground/80"
    >
      {source?.short ?? 'AI'}
    </span>
  )
}

function Meta({ item, source }: { item: NewsItem; source?: SourceStatus }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-muted-foreground">
      <span className="text-foreground/80">{source?.name}</span>
      <span aria-hidden="true">/</span>
      <TimeAgo iso={item.date} />
      {source?.kind === 'lab' && (
        <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[10px] text-primary">lab</span>
      )}
    </p>
  )
}

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

function LeadStory({ item, source }: { item: NewsItem; source?: SourceStatus }) {
  return (
    <a
      href={item.link}
      {...ext}
      className="glass-strong group/lead grid overflow-hidden rounded-3xl md:grid-cols-[1.3fr_1fr]"
    >
      <div className="relative aspect-[16/10] overflow-hidden md:aspect-auto md:min-h-[22rem]">
        <Thumb item={item} source={source} big className="absolute inset-0 size-full group-hover/lead:scale-[1.03]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:via-transparent md:to-background/40" />
        <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 font-mono text-[11px] text-foreground backdrop-blur-md">
          <span className="relative flex size-1.5" aria-hidden="true">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/70 motion-reduce:hidden" />
            <span className="relative size-1.5 rounded-full bg-primary" />
          </span>
          Top story
        </span>
      </div>
      <div className="flex flex-col p-6 sm:p-8">
        <Meta item={item} source={source} />
        <h2 className="mt-4 text-balance font-display text-[clamp(1.6rem,2.6vw,2.3rem)] font-bold leading-[1.08] tracking-[-0.01em] transition-colors duration-300 group-hover/lead:text-primary">
          {item.title}
        </h2>
        {item.summary && <p className="mt-4 max-w-[52ch] text-pretty leading-relaxed text-muted-foreground">{item.summary}</p>}
        <span className="mt-auto flex items-center gap-1.5 pt-6 text-sm font-medium">
          Read on {source?.name}
          <ArrowUpRight
            className="size-4 text-primary transition-transform duration-300 group-hover/lead:-translate-y-0.5 group-hover/lead:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </a>
  )
}

function FeatureCard({ item, source }: { item: NewsItem; source?: SourceStatus }) {
  return (
    <a href={item.link} {...ext} className="glass-strong group/f flex flex-col overflow-hidden rounded-3xl">
      <div className="relative aspect-[16/9] overflow-hidden">
        <Thumb item={item} source={source} className="absolute inset-0 size-full group-hover/f:scale-[1.04]" />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <Meta item={item} source={source} />
        <h3 className="mt-3 line-clamp-3 text-pretty font-display text-xl font-semibold leading-snug transition-colors duration-300 group-hover/f:text-primary">
          {item.title}
        </h3>
        <span className="mt-auto flex items-center gap-1 pt-4 font-mono text-[11px] text-muted-foreground">
          {new URL(item.link).hostname.replace(/^www\./, '')}
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </span>
      </div>
    </a>
  )
}

function Row({ item, source }: { item: NewsItem; source?: SourceStatus }) {
  return (
    <li>
      <a
        href={item.link}
        {...ext}
        className="group/row -mx-3 flex gap-4 rounded-2xl px-3 py-4 transition-colors duration-300 hover:bg-white/[0.035] sm:gap-5"
      >
        <Badge source={source} />
        <div className="min-w-0 flex-1">
          <Meta item={item} source={source} />
          <h3 className="mt-1.5 text-pretty text-[16.5px] font-medium leading-snug text-foreground transition-colors duration-300 group-hover/row:text-primary">
            {item.title}
            <ArrowUpRight
              className="ml-1 inline size-3.5 -translate-y-px opacity-0 transition-opacity duration-300 group-hover/row:opacity-100"
              aria-hidden="true"
            />
          </h3>
          {item.summary && <p className="mt-1.5 line-clamp-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{item.summary}</p>}
        </div>
        {item.image && (
          <div className="relative hidden h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-white/[0.06] sm:block">
            <Thumb item={item} source={source} className="absolute inset-0 size-full group-hover/row:scale-[1.05]" />
          </div>
        )}
      </a>
    </li>
  )
}

type Kind = 'all' | SourceKind

export function NewsFeed({ items, sources }: { items: NewsItem[]; sources: SourceStatus[] }) {
  const [kind, setKind] = useState<Kind>('all')
  const [only, setOnly] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const now = useNow()
  const byId = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources])

  const counts = useMemo(() => {
    const c = { all: items.length, lab: 0, press: 0 } as Record<Kind, number>
    for (const i of items) c[byId.get(i.source)?.kind ?? 'press']++
    return c
  }, [items, byId])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((i) => {
      const s = byId.get(i.source)
      if (only) {
        if (i.source !== only) return false
      } else if (kind !== 'all' && s?.kind !== kind) return false
      return !q || i.title.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q)
    })
  }, [items, byId, kind, only, query])

  // The lead and the two features are the newest stories that come with a picture.
  const { lead, features, rest } = useMemo(() => {
    const pics = shown.slice(0, 14).filter((i) => i.image)
    const lead = pics[0] ?? shown[0]
    const features = pics.filter((i) => i !== lead).slice(0, 2)
    const taken = new Set([lead, ...features])
    return { lead, features, rest: shown.filter((i) => !taken.has(i)) }
  }, [shown])

  const groups = useMemo(() => {
    const map = new Map<string, NewsItem[]>()
    for (const i of rest) {
      const k = dayKey(i.date)
      map.set(k, [...(map.get(k) ?? []), i])
    }
    return [...map.entries()]
  }, [rest])

  const dayLabel = (key: string) => {
    if (now !== null) {
      const today = new Date(now).toISOString().slice(0, 10)
      const yesterday = new Date(now - 864e5).toISOString().slice(0, 10)
      if (key === today) return 'Today'
      if (key === yesterday) return 'Yesterday'
    }
    return dayFmt.format(new Date(`${key}T12:00:00Z`))
  }

  const pick = (k: Kind) => {
    setKind(k)
    setOnly(null)
  }

  const filterKey = `${kind}|${only}|${query}`

  return (
    <>
      {/* Filters: stick under the nav while reading. */}
      <div className="relative z-30 -mx-2 mt-12 px-2 lg:sticky lg:top-24">
        <div className="glass-strong flex flex-col gap-2 rounded-2xl bg-background/85 p-2 backdrop-blur-xl lg:flex-row lg:items-center">
          <div role="radiogroup" aria-label="Kind of source" className="flex shrink-0 gap-1">
            {(['all', 'lab', 'press'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k && !only}
                onClick={() => pick(k)}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3.5 py-2 font-mono text-[12.5px] transition-colors duration-300',
                  kind === k && !only ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-white/[0.05] hover:text-foreground',
                )}
              >
                {k === 'all' ? 'All' : k === 'lab' ? 'Labs' : 'Press'}
                <span className="tabular-nums opacity-70">{counts[k]}</span>
              </button>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] [scrollbar-width:none] lg:border-l lg:border-white/[0.07] lg:pl-2 [&::-webkit-scrollbar]:hidden">
            {sources
              .filter((s) => s.count > 0)
              .map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={only === s.id}
                  onClick={() => setOnly(only === s.id ? null : s.id)}
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] transition-colors duration-300',
                    only === s.id ? 'bg-white/[0.1] text-foreground' : 'text-muted-foreground hover:bg-white/[0.05] hover:text-foreground',
                  )}
                >
                  {s.name}
                </button>
              ))}
          </div>
          <label className="relative flex shrink-0 items-center lg:w-56">
            <span className="sr-only">Search headlines</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines"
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

      <AnimatePresence mode="wait">
        <motion.div
          key={filterKey}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        >
          {shown.length === 0 ? (
            <div className="glass-strong mt-6 rounded-3xl px-6 py-16 text-center">
              <p className="font-display text-2xl font-bold">Nothing here yet.</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-muted-foreground">
                {query ? `No headline matches “${query}”.` : 'This source has no stories from the last 30 days.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  pick('all')
                }}
                className="mt-6 rounded-xl border border-white/10 px-4 py-2 text-sm transition-colors hover:border-primary/50"
              >
                Show all stories
              </button>
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-4 lg:grid-cols-12">
                {lead && (
                  <div className="lg:col-span-12">
                    <LeadStory item={lead} source={byId.get(lead.source)} />
                  </div>
                )}
                {features.map((f) => (
                  <div key={f.id} className="lg:col-span-6">
                    <FeatureCard item={f} source={byId.get(f.source)} />
                  </div>
                ))}
              </div>

              <div className="mt-14 grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  {groups.map(([key, list]) => (
                    <section key={key} aria-label={dayLabel(key)} className="mb-10 last:mb-0">
                      <h2 className="flex items-baseline gap-3 font-display text-2xl font-bold">
                        {dayLabel(key)}
                        <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
                          {list.length} {list.length === 1 ? 'story' : 'stories'}
                        </span>
                      </h2>
                      <ul className="mt-3">
                        {list.map((i) => (
                          <Row key={i.id} item={i} source={byId.get(i.source)} />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>

                <aside className="lg:col-span-4">
                  <div className="flex flex-col gap-4 lg:sticky lg:top-44">
                    <div className="glass-strong rounded-3xl p-5">
                      <p className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                        <span>sources</span>
                        <span className="tabular-nums">
                          {sources.filter((s) => s.ok).length}/{sources.length} online
                        </span>
                      </p>
                      <ul className="mt-3 flex flex-col">
                        {sources.map((s) => (
                          <li key={s.id}>
                            <a
                              href={s.home}
                              {...ext}
                              className="group/s -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.04]"
                            >
                              <span
                                className={cn('size-1.5 shrink-0 rounded-full', s.ok ? 'bg-primary shadow-[0_0_8px_var(--primary)]' : 'bg-muted-foreground/40')}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 truncate text-sm">{s.name}</span>
                              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                {s.ok ? s.count : 'offline'}
                              </span>
                              <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover/s:opacity-100" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="glass-strong rounded-3xl p-5">
                      <p className="font-mono text-[11px] text-muted-foreground">from {site.handle.toLowerCase()}</p>
                      <p className="mt-2 font-display text-lg font-bold leading-snug">Build with what you read about.</p>
                      <div className="mt-4 flex flex-col gap-2">
                        <a
                          href="/skills"
                          className="group/l flex items-center justify-between rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
                        >
                          Claude Skills Universe
                          <ArrowUpRight className="size-4 transition-transform group-hover/l:-translate-y-0.5 group-hover/l:translate-x-0.5" aria-hidden="true" />
                        </a>
                        <a
                          href={site.links.github}
                          {...ext}
                          className="group/l flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm font-medium transition-colors hover:border-primary/40"
                        >
                          <span className="flex items-center gap-2">
                            <GithubMark className="size-4" />
                            GitHub repositories
                          </span>
                          <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover/l:-translate-y-0.5 group-hover/l:translate-x-0.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </>
  )
}
