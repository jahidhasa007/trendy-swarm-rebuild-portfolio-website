import { NewsSpotlight } from '@/components/news/news-spotlight'
import { type MapDot, type MapLabel, WorldMap } from '@/components/ui/world-map'
import { getNews } from '@/lib/news'
import { site } from '@/lib/site'

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

/*
 * Where the signal comes from. Solid routes are the newsrooms and labs this feed reads, each flowing
 * into one hub (set its city in ROUTES); the faint ones stand for the open-source builders whose skills are collected here.
 */
const ROUTES: MapDot[] = [
  { start: { city: 'sanFrancisco' }, end: { city: 'dhaka' }, live: true },
  { start: { city: 'newYork' }, end: { city: 'dhaka' }, live: true },
  { start: { city: 'london' }, end: { city: 'dhaka' }, live: true },
  { start: { city: 'boston' }, end: { city: 'dhaka' }, live: true },
  { start: { city: 'paris' }, end: { city: 'dhaka' } },
  { start: { city: 'saoPaulo' }, end: { city: 'dhaka' } },
  { start: { city: 'beijing' }, end: { city: 'dhaka' } },
  { start: { city: 'tokyo' }, end: { city: 'dhaka' } },
  { start: { city: 'sydney' }, end: { city: 'dhaka' } },
  { start: { city: 'bengaluru' }, end: { city: 'dhaka' } },
]
const LABELS: MapLabel[] = [
  { city: 'sanFrancisco', label: 'Bay Area', sub: 'OpenAI, Google AI, TechCrunch', place: 'above-right' },
  { city: 'newYork', label: 'US East', sub: 'Verge, Wired, Ars, MIT TR', place: 'below-right' },
  { city: 'london', label: 'London', sub: 'Google DeepMind', place: 'above-left' },
  { city: 'dhaka', label: `${site.handle} · ${site.location}`, sub: 'every signal, one place', place: 'below-left', hub: true },
]

/* The newest AI headlines on the home page: one lead story, a short list, and the way into /news. */
export async function LatestNews() {
  const { items, sources } = await getNews()
  if (items.length === 0) return null
  // Six top stories for the rotation: the newest ones with a picture first, then the newest of the rest.
  const withPic = items.slice(0, 20).filter((i) => i.image)
  const stories = [...withPic, ...items.filter((i) => !withPic.includes(i))]
    .slice(0, 6)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  const online = sources.filter((s) => s.ok)

  return (
    <section id="latest-news" className="mx-auto max-w-7xl px-5 py-20 sm:py-28 lg:px-10">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="relative z-10 lg:col-span-5">
          <p className="flex items-center gap-2 font-mono text-[12px] text-primary">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/70 motion-reduce:hidden" />
              <span className="relative size-1.5 rounded-full bg-primary" />
            </span>
            signal.live
          </p>
          <h2 className="mt-4 text-balance font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.015em]">
            The world&apos;s AI, <span className="text-muted-foreground">in one place.</span>
          </h2>
          <p className="mt-5 max-w-[46ch] text-pretty text-lg leading-relaxed text-muted-foreground">
            Headlines from the labs and newsrooms that move AI, and the open-source skills builders share, gathered here so
            you never need ten tabs open.
          </p>
          <dl className="mt-8 grid max-w-md grid-cols-3 gap-4">
            {[
              { value: `${online.length}`, label: 'sources live' },
              { value: `${items.length}`, label: 'stories now' },
              // The page is rebuilt every 30 minutes (revalidate in app/page.tsx).
              { value: '30m', label: 'refresh' },
            ].map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-display text-3xl font-bold tabular-nums">{s.value}</dd>
                <dd className="font-mono text-[11px] text-muted-foreground">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="relative -mx-5 sm:mx-0 lg:col-span-7 lg:-mr-8">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[10%] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_14%,transparent),transparent)]"
          />
          <div className="relative [mask-image:radial-gradient(ellipse_80%_72%_at_50%_50%,black_62%,transparent_100%)]">
            <WorldMap dots={ROUTES} labels={LABELS} />
          </div>
          <figcaption className="relative -mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 text-xs text-muted-foreground lg:justify-end lg:pr-16">
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" aria-hidden="true" />
              Live news sources
            </span>
            <span className="flex items-center gap-2">
              <span className="h-px w-5 rounded-full bg-primary/50" aria-hidden="true" />
              Open-source skills from everywhere
            </span>
          </figcaption>
        </figure>
      </div>

      <NewsSpotlight stories={stories} sources={sources} total={items.length} />

      <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11.5px] text-muted-foreground" aria-label="Sources">
        {sources.map((s) => (
          <li key={s.id}>
            <a href={s.home} {...ext} className="flex items-center gap-1.5 transition-colors hover:text-foreground">
              <span className={s.ok ? 'size-1.5 rounded-full bg-primary' : 'size-1.5 rounded-full bg-muted-foreground/40'} aria-hidden="true" />
              {s.name}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
