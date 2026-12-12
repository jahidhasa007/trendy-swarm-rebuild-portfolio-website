'use client'

import { ArrowUpRight, ChevronDown, KeyRound, LockKeyhole, Search, Shuffle, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/* One API, as the build script stores it: name, link, description, auth ('' = none), https (1/0), cors. */
export type Api = [string, string, string, string, number, string]
export type ApiCategory = { name: string; slug: string; count: number }
/** `mine`: added from the admin panel; shown first and marked. */
type Row = { api: Api; cat: string; mine?: boolean }

const PAGE = 48
const AUTH = [
  { id: 'any', label: 'Any auth' },
  { id: 'none', label: 'No key' },
  { id: 'apiKey', label: 'API key' },
  { id: 'OAuth', label: 'OAuth' },
] as const
type Auth = (typeof AUTH)[number]['id']

function authLabel(a: string) {
  if (!a) return 'No key'
  if (a === 'apiKey') return 'API key'
  return a
}

function ApiCard({ row, showCat, lit, mineLabel }: { row: Row; showCat: boolean; lit: boolean; mineLabel: string }) {
  const [name, url, desc, auth, https, cors] = row.api
  let host = ''
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {}
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="min-w-0"
    >
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'group/api flex h-full flex-col rounded-2xl border bg-white/[0.02] p-4 transition-[border-color,background-color,box-shadow] duration-300 hover:border-primary/40 hover:bg-white/[0.04] sm:p-5',
          lit ? 'border-primary/70 shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_18%,transparent)]' : 'border-white/[0.07]',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-[17px] font-semibold leading-snug transition-colors duration-300 group-hover/api:text-primary">
              {name}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
              {showCat ? `${row.cat} · ` : ''}
              {host}
            </p>
          </div>
          <ArrowUpRight
            className="mt-1 size-4 shrink-0 text-muted-foreground transition-[color,transform] duration-300 group-hover/api:-translate-y-0.5 group-hover/api:translate-x-0.5 group-hover/api:text-primary"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2.5 line-clamp-2 text-pretty text-sm leading-relaxed text-muted-foreground">{desc}</p>
        <ul className="mt-auto flex flex-wrap gap-1.5 pt-4 font-mono text-[10.5px]">
          {row.mine && <li className="rounded-md border border-primary/40 px-1.5 py-0.5 text-primary">{mineLabel}</li>}
          <li
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5',
              auth ? 'bg-white/[0.05] text-foreground/75' : 'bg-primary/15 text-primary',
            )}
          >
            <KeyRound className="size-3" aria-hidden="true" />
            {authLabel(auth)}
          </li>
          {https ? (
            <li className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-1.5 py-0.5 text-foreground/75">
              <LockKeyhole className="size-3" aria-hidden="true" />
              HTTPS
            </li>
          ) : null}
          {cors === 'Yes' && <li className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-foreground/75">CORS</li>}
        </ul>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </motion.li>
  )
}

/*
 * The full Public APIs list, searchable. The page renders a first look on the server (`preview`);
 * the whole list (about 350 KB) loads as its own chunk once the page is open, so it never weighs
 * on the rest of the site. A category can be linked with a hash, like /apis#weather.
 */
export function ApiDirectory({
  categories,
  preview,
  total,
  mine = [],
  mineLabel = 'My pick',
}: {
  categories: ApiCategory[]
  preview: Row[]
  total: number
  /** APIs added from the admin panel. */
  mine?: Row[]
  mineLabel?: string
}) {
  const [all, setAll] = useState<Row[] | null>(null)
  const [cat, setCat] = useState('all')
  const [auth, setAuth] = useState<Auth>('any')
  const [https, setHttps] = useState(false)
  const [cors, setCors] = useState(false)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [lit, setLit] = useState<string | null>(null)
  const q = useDeferredValue(query.trim().toLowerCase())
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    import('@/lib/public-apis.json').then((m) => {
      if (!live) return
      const data = (m.default ?? m) as unknown as { categories: { name: string; apis: Api[] }[] }
      const taken = new Set(mine.map((r) => r.api[1]))
      setAll([...mine, ...data.categories.flatMap((c) => c.apis.filter((api) => !taken.has(api[1])).map((api) => ({ api, cat: c.name })))])
    })
    const fromHash = () => {
      const h = decodeURIComponent(location.hash.slice(1))
      if (categories.some((c) => c.slug === h)) {
        setCat(h)
        setLimit(PAGE)
        // There is no element with that id, so bring the list into view ourselves.
        requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      }
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => {
      live = false
      window.removeEventListener('hashchange', fromHash)
    }
  }, [categories, mine])

  const catName = categories.find((c) => c.slug === cat)?.name
  const rows = useMemo(() => {
    const src = all ?? [...mine, ...preview]
    return src.filter(({ api, cat: c }) => {
      if (catName && c !== catName) return false
      if (auth === 'none' ? api[3] !== '' : auth !== 'any' && api[3] !== auth) return false
      if (https && !api[4]) return false
      if (cors && api[5] !== 'Yes') return false
      if (q && !`${api[0]} ${api[2]} ${c}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [all, mine, preview, catName, auth, https, cors, q])

  const shown = rows.slice(0, limit)
  const filtered = cat !== 'all' || auth !== 'any' || https || cors || q !== ''
  const reset = () => {
    setCat('all')
    setAuth('any')
    setHttps(false)
    setCors(false)
    setQuery('')
    setLimit(PAGE)
    if (location.hash) history.replaceState(null, '', location.pathname)
  }
  const pick = (slug: string) => {
    setCat(slug)
    setLimit(PAGE)
    history.replaceState(null, '', slug === 'all' ? location.pathname : `#${slug}`)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // A random API from what the filters allow, moved to the front and lit up for a moment.
  const surprise = () => {
    if (!rows.length) return
    const r = rows[Math.floor(Math.random() * rows.length)]
    setLit(r.api[1])
    window.setTimeout(() => setLit((v) => (v === r.api[1] ? null : v)), 2600)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const ordered = lit ? [...shown.filter((r) => r.api[1] === lit), ...shown.filter((r) => r.api[1] !== lit)] : shown
  if (lit && !shown.some((r) => r.api[1] === lit)) {
    const r = rows.find((x) => x.api[1] === lit)
    if (r) ordered.unshift(r)
  }

  const chip = (on: boolean) =>
    cn(
      'rounded-lg px-3 py-1.5 font-mono text-[12px] transition-colors duration-300',
      on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-white/[0.05] hover:text-foreground',
    )

  return (
    <section id="directory" aria-label="API directory" className="scroll-mt-28 lg:grid lg:grid-cols-[15rem_1fr] lg:gap-8">
      {/* Categories: a sticky list on desktop, a select on phones. */}
      <nav aria-label="API categories" className="hidden lg:block">
        <div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto pb-6 pr-1 [scrollbar-width:thin]" data-swarm-dock>
          <p className="px-3 pb-2 font-mono text-[11px] text-muted-foreground">{categories.length} categories</p>
          <ul className="space-y-0.5">
            {[{ name: 'All APIs', slug: 'all', count: total }, ...categories].map((c) => (
              <li key={c.slug}>
                <button
                  type="button"
                  onClick={() => pick(c.slug)}
                  aria-current={cat === c.slug ? 'true' : undefined}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-[13.5px] transition-colors duration-300',
                    cat === c.slug ? 'bg-white/[0.07] text-foreground' : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground',
                  )}
                >
                  <span className="truncate">{c.name}</span>
                  <span className={cn('font-mono text-[11px] tabular-nums', cat === c.slug ? 'text-primary' : 'opacity-60')}>
                    {c.count.toLocaleString('en-US')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div ref={topRef} className="min-w-0 scroll-mt-28">
        <div className="glass-strong z-20 flex lg:sticky lg:top-24 flex-col gap-3 rounded-2xl p-2.5 sm:p-3">
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search APIs</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLimit(PAGE)
                }}
                placeholder={`Search ${total.toLocaleString('en-US')} APIs`}
                className="h-11 w-full rounded-xl border border-white/[0.07] bg-background/60 pl-10 pr-10 text-[15px] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={surprise}
              disabled={!rows.length}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-white/10 px-3.5 text-sm font-medium transition-colors duration-300 hover:border-primary/50 hover:text-primary disabled:opacity-40 sm:px-4"
            >
              <Shuffle className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Surprise me</span>
              <span className="sr-only sm:hidden">Show a random API</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <label className="relative lg:hidden">
              <span className="sr-only">Category</span>
              <select
                value={cat}
                onChange={(e) => pick(e.target.value)}
                className="h-9 appearance-none rounded-lg border border-white/10 bg-background/60 pl-3 pr-8 font-mono text-[12px] outline-none focus:border-primary/50"
              >
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </label>
            <div role="radiogroup" aria-label="Authentication" className="flex flex-wrap gap-0.5 rounded-xl bg-white/[0.03] p-0.5">
              {AUTH.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={auth === a.id}
                  onClick={() => {
                    setAuth(a.id)
                    setLimit(PAGE)
                  }}
                  className={chip(auth === a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <button type="button" aria-pressed={https} onClick={() => setHttps((v) => !v)} className={cn(chip(https), 'border border-white/[0.07]')}>
              HTTPS
            </button>
            <button type="button" aria-pressed={cors} onClick={() => setCors((v) => !v)} className={cn(chip(cors), 'border border-white/[0.07]')}>
              CORS
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-baseline justify-between gap-4 px-1">
          <h2 className="font-display text-2xl font-bold">{catName ?? 'All APIs'}</h2>
          <p className="font-mono text-[12px] text-muted-foreground" aria-live="polite">
            {all ? `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'API' : 'APIs'}` : 'loading the full list…'}
            {filtered && (
              <button type="button" onClick={reset} className="ml-3 text-primary hover:underline">
                Reset
              </button>
            )}
          </p>
        </div>

        {rows.length === 0 && all ? (
          <div className="mt-4 rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center">
            <p className="font-display text-xl font-semibold">No API matches all of that.</p>
            <p className="mt-2 text-muted-foreground">Try fewer filters, or another word.</p>
            <button type="button" onClick={reset} className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
              Show every API
            </button>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {ordered.map((r) => (
                <ApiCard key={`${r.cat}-${r.api[1]}-${r.api[0]}`} row={r} showCat={!catName} lit={lit === r.api[1]} mineLabel={mineLabel} />
              ))}
            </AnimatePresence>
          </ul>
        )}

        {rows.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE * 2)}
            className="mx-auto mt-6 flex items-center gap-2 rounded-xl border border-white/10 px-5 py-3 text-sm font-medium transition-colors duration-300 hover:border-primary/50 hover:text-primary"
          >
            Show more
            <span className="font-mono text-[12px] text-muted-foreground">{(rows.length - limit).toLocaleString('en-US')} left</span>
          </button>
        )}
      </div>
    </section>
  )
}
