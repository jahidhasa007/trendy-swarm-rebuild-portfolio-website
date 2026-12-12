import type { Metadata } from 'next'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { type Api, ApiDirectory } from '@/components/apis/api-directory'
import { McpConnect } from '@/components/mcp/mcp-connect'
import { CopyCommand } from '@/components/portfolio/copy-command'
import { SiteNav } from '@/components/portfolio/site-nav'
import { GithubMark } from '@/components/ui/github-mark'
import { MINE_LABEL, MY_APIS } from '@/lib/library'
import data from '@/lib/public-apis.json'
import { SKILLS_REPO } from '@/lib/skills-repo'
import { site } from '@/lib/site'

const list = data as unknown as { built: string; total: number; upstream: string; source: string; categories: { name: string; slug: string; apis: Api[] }[] }
// APIs added from the admin panel count in their category; one that is already in the list counts once.
const mineUrls = new Set(MY_APIS.map((m) => m.api[1]))
const categories = list.categories.map((c) => ({
  name: c.name,
  slug: c.slug,
  count: c.apis.filter((a) => !mineUrls.has(a[1])).length + MY_APIS.filter((m) => m.slug === c.slug).length,
}))
const flat = [...MY_APIS.map((m) => m.api), ...list.categories.flatMap((c) => c.apis.filter((a) => !mineUrls.has(a[1])))]
const TOTAL = flat.length
const MINE = MY_APIS.map((m) => ({ api: m.api, cat: m.cat, mine: true }))
const fmt = (n: number) => n.toLocaleString('en-US')

const STATS = [
  { value: fmt(TOTAL), label: 'free APIs' },
  { value: String(categories.length), label: 'categories' },
  { value: fmt(flat.filter((a) => a[3] === '').length), label: 'need no key' },
  { value: fmt(flat.filter((a) => a[4]).length), label: 'on HTTPS' },
]

/* The biggest categories, for the hero's quick links. */
const TOP = [...categories].sort((a, b) => b.count - a.count).slice(0, 8)

/* A first look for the server render: the first few APIs of the biggest categories. */
const PREVIEW = TOP.slice(0, 6).flatMap((c) =>
  list.categories
    .find((x) => x.slug === c.slug)!
    .apis.filter((a) => !mineUrls.has(a[1]))
    .slice(0, 8)
    .map((api) => ({ api, cat: c.name })),
)

export const metadata: Metadata = {
  title: `Public APIs directory | ${site.handle}`,
  description: `${fmt(TOTAL)} free APIs in ${categories.length} categories, from weather and finance to games and machine learning. Search by name, filter by auth, HTTPS and CORS.`,
}

export default function ApisPage() {
  return (
    <div className="relative overflow-x-clip">
      <SiteNav />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem] bg-[radial-gradient(50%_60%_at_20%_0%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_70%)]"
      />
      <main id="main" className="mx-auto max-w-7xl px-5 pb-24 pt-32 sm:pt-40 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <p className="font-mono text-[13px] text-primary">&gt; library / api directory</p>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.6rem,6vw,5.2rem)] font-bold leading-[0.98] tracking-[-0.02em]">
              Free APIs <span className="text-muted-foreground">for anything you build.</span>
            </h1>
            <p className="mt-6 max-w-[56ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              The Public APIs list from the {SKILLS_REPO.name} repo, all {fmt(list.total)} of them{MY_APIS.length ? `, plus ${MY_APIS.length} I added myself` : ''}, searchable in one place. Find
              one for weather, payments, maps, games or machine learning, check whether it needs a key, and open its docs.
            </p>
            <div className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <CopyCommand command={`cd ${SKILLS_REPO.name}/public-apis`} />
              </div>
              <a
                href="#directory"
                className="group/b flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-[filter] duration-300 hover:brightness-110"
              >
                Search the list
                <ArrowDown className="size-4 transition-transform duration-300 group-hover/b:translate-y-0.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/[0.07] bg-white/[0.07]">
              {STATS.map((s) => (
                <div key={s.label} className="bg-background/90 p-5 sm:p-6">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-3xl font-bold tabular-nums sm:text-4xl">{s.value}</dd>
                  <dd className="mt-1 font-mono text-[11px] text-muted-foreground">{s.label}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Popular categories">
              {TOP.map((c) => (
                <li key={c.slug}>
                  <a
                    href={`#${c.slug}`}
                    className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-2.5 py-1 font-mono text-[11.5px] text-muted-foreground transition-colors duration-300 hover:border-primary/40 hover:text-foreground"
                  >
                    {c.name}
                    <span className="tabular-nums opacity-60">{c.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 sm:mt-20">
          <ApiDirectory categories={categories} preview={PREVIEW} total={TOTAL} mine={MINE} mineLabel={MINE_LABEL} />
        </div>

        <div className="mt-24">
          <McpConnect />
        </div>

        <footer className="mt-24 flex flex-col items-start justify-between gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center">
          <p className="max-w-[64ch]">
            List by the{' '}
            <a href={list.upstream} target="_blank" rel="noopener noreferrer" className="text-foreground underline-offset-4 hover:underline">
              public-apis
            </a>{' '}
            community (MIT), kept in {SKILLS_REPO.name}. Each API has its own terms; check them before you ship. Updated {list.built}.
          </p>
          <div className="flex items-center gap-5">
            <a
              href={list.source}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-foreground transition-colors hover:text-primary"
            >
              <GithubMark className="size-4" />
              Folder on GitHub
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a href="/skills" className="group/b flex items-center gap-2 text-foreground transition-colors hover:text-primary">
              <ArrowLeft className="size-4 transition-transform group-hover/b:-translate-x-0.5" aria-hidden="true" />
              Skills library
            </a>
          </div>
        </footer>
      </main>
    </div>
  )
}
