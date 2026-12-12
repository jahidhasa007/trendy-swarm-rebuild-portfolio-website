import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { NewsFeed, TimeAgo } from '@/components/news/news-feed'
import { SiteNav } from '@/components/portfolio/site-nav'
import { getNews } from '@/lib/news'
import { site } from '@/lib/site'

// The feeds are read again at most every 30 minutes.
export const revalidate = 1800

export const metadata: Metadata = {
  title: `AI newsfeed | ${site.handle}`,
  description:
    'Live AI headlines from OpenAI, Google DeepMind, Hugging Face, The Verge, MIT Technology Review and more, each linked to its source.',
}

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })

export default async function NewsPage() {
  const { items, sources, fetchedAt } = await getNews()
  const online = sources.filter((s) => s.ok).length

  // Stories per day over the last week, for the signal chart.
  const end = new Date(fetchedAt)
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end.getTime() - (6 - i) * 864e5)
    const key = d.toISOString().slice(0, 10)
    return { key, label: dayFmt.format(d), count: items.filter((x) => x.date.startsWith(key)).length }
  })
  const peak = Math.max(1, ...days.map((d) => d.count))
  const week = days.reduce((n, d) => n + d.count, 0)

  return (
    <div className="relative overflow-x-clip">
      <SiteNav />
      {/* Soft wash of the theme colour behind the header. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[38rem] bg-[radial-gradient(60%_70%_at_75%_0%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_70%)]"
      />
      <main id="main" className="mx-auto max-w-7xl px-5 pb-24 pt-32 sm:pt-40 lg:px-10">
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="font-mono text-[13px] text-primary">&gt; signal / ai newsfeed</p>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.7rem,6.4vw,5.4rem)] font-bold leading-[0.98] tracking-[-0.02em]">
              What&apos;s moving <span className="text-muted-foreground">in AI.</span>
            </h1>
            <p className="mt-6 max-w-[54ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              Live headlines from the labs and the press, read straight from each source&apos;s own feed. Every story links to
              the original.
            </p>
          </div>

          {/* Signal panel: real counts from the feed. */}
          <div className="glass-strong rounded-3xl p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="relative flex size-1.5" aria-hidden="true">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/70 motion-reduce:hidden" />
                  <span className="relative size-1.5 rounded-full bg-primary" />
                </span>
                signal.live
              </span>
              <span>
                updated <TimeAgo iso={fetchedAt} /> · {timeFmt.format(end)} UTC
              </span>
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3">
              {[
                { label: 'stories', value: items.length },
                { label: 'this week', value: week },
                { label: 'sources', value: `${online}/${sources.length}` },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="font-mono text-[11px] text-muted-foreground">{s.label}</dt>
                  <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
            <figure className="mt-6">
              <div
                role="img"
                aria-label={`Stories per day this week: ${days.map((d) => `${d.label} ${d.count}`).join(', ')}`}
                className="flex h-24 items-end gap-2"
              >
                {days.map((d, i) => (
                  <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">{d.count || ''}</span>
                    <span
                      className={
                        i === days.length - 1
                          ? 'w-full rounded-md bg-primary shadow-[0_0_18px_-4px_var(--primary)]'
                          : 'w-full rounded-md bg-primary/30'
                      }
                      style={{ height: `${Math.max(4, (d.count / peak) * 72)}%` }}
                    />
                  </div>
                ))}
              </div>
              <figcaption className="mt-2 flex gap-2 font-mono text-[10px] text-muted-foreground">
                {days.map((d) => (
                  <span key={d.key} className="flex-1 text-center">
                    {d.label}
                  </span>
                ))}
              </figcaption>
            </figure>
          </div>
        </div>

        {items.length > 0 ? (
          <NewsFeed items={items} sources={sources} />
        ) : (
          <div className="glass-strong mt-12 rounded-3xl px-6 py-16 text-center">
            <p className="font-display text-2xl font-bold">The feeds could not be reached.</p>
            <p className="mx-auto mt-2 max-w-[46ch] text-muted-foreground">
              None of the sources answered just now. The page checks again every 30 minutes.
            </p>
          </div>
        )}

        <footer className="mt-24 flex flex-col items-start justify-between gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center">
          <p className="max-w-[60ch]">Headlines and summaries belong to their publishers. {site.handle} only links to them.</p>
          <a href="/" className="group/b flex items-center gap-2 text-foreground transition-colors hover:text-primary">
            <ArrowLeft className="size-4 transition-transform group-hover/b:-translate-x-0.5" aria-hidden="true" />
            Back to {site.handle}
          </a>
        </footer>
      </main>
    </div>
  )
}
