'use client'

import { ArrowUpRight, Check, Lock } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { ImageSlot } from '@/components/fx/image-slot'
import { Tilt } from '@/components/fx/motion-fx'
import { type Project, projects, site } from '@/lib/site'

/*
 * Selected work as a stack of case cards (the site's first Work design, brought back and polished).
 * On large screens each card pins under the nav and the next one slides up over it; the card
 * being covered eases back and darkens, and each pins a little lower than the one before, so
 * the edges of the earlier cards stay visible as a stack. Below lg the cards simply follow
 * each other.
 *
 * Kept cheap: the scroll effect is one scale and one overlay opacity per card (both compositor
 * properties), cards are solid surfaces (no backdrop blur stacked on backdrop blur), and the
 * screenshot is a single responsive image.
 */

const pad = (n: number) => String(n).padStart(2, '0')
const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

/* Glass made from the page's own tone (Apple-style): a thin layer of the theme's dark surface
   colour, a very light white sheen on top and a frosted blur behind. It takes the hue of the
   current theme's background, never the accent, so it blends with the page in every palette. */
const SURFACE =
  'rounded-[26px] border border-white/[0.08] bg-[linear-gradient(160deg,rgb(255_255_255/0.035),rgb(255_255_255/0.01)_40%,transparent),linear-gradient(color-mix(in_oklch,var(--surface)_55%,transparent),color-mix(in_oklch,var(--surface)_40%,transparent))] backdrop-blur-2xl backdrop-saturate-[1.2] shadow-[inset_0_1px_0_rgb(255_255_255/0.13),inset_0_-1px_0_rgb(255_255_255/0.03),0_40px_80px_-40px_rgb(0_0_0/0.9)]'

/* Specular rim: a gradient border that is brightest at the top-left, like light on glass. */
function GlassRim() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] p-px [mask-composite:exclude] [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] bg-[linear-gradient(140deg,rgb(255_255_255/0.35),rgb(255_255_255/0.06)_30%,transparent_55%,rgb(255_255_255/0.1))]"
    />
  )
}

function BrowserFrame({ project }: { project: Project }) {
  return (
    <Tilt max={4}>
      <a
        href={project.link}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${project.title} (${host(project.link)}) in a new tab`}
        className="group/shot block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-surface"
      >
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-background shadow-[0_30px_60px_-28px_oklch(0_0_0/90%)] transition-[border-color,box-shadow] duration-500 group-hover/shot:border-primary/40 group-hover/shot:shadow-[0_30px_70px_-28px_color-mix(in_oklch,var(--primary)_45%,black)]">
          <div className="flex items-center gap-3 border-b border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-white/15" />
              <span className="size-2.5 rounded-full bg-white/15" />
              <span className="size-2.5 rounded-full bg-primary/70" />
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
              <Lock className="size-3 shrink-0 opacity-60" aria-hidden="true" />
              <span className="truncate">{host(project.link)}</span>
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[10.5px] text-primary">
              <span className="size-1.5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" aria-hidden="true" />
              live
            </span>
          </div>
          <div className="relative overflow-hidden">
            <ImageSlot
              image={project.image}
              fallback={<div className="size-full bg-surface" />}
              className="aspect-[16/10]"
              imgClassName="transition-transform duration-[1.1s] ease-[cubic-bezier(.16,1,.3,1)] group-hover/shot:scale-[1.045]"
              sizes="(min-width: 1024px) 42vw, 92vw"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-2 items-center justify-end gap-1.5 bg-[linear-gradient(to_top,rgb(6_6_10/0.85),transparent)] px-4 pb-3 pt-10 text-sm font-semibold text-white opacity-0 transition-[opacity,translate] duration-500 group-hover/shot:translate-y-0 group-hover/shot:opacity-100"
            >
              Open live site <ArrowUpRight className="size-4 text-primary" />
            </span>
          </div>
        </div>
      </a>
    </Tilt>
  )
}

function StackCard({ project, index }: { project: Project; index: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const isLast = index === projects.length - 1
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.93])
  const shade = useTransform(scrollYProgress, [0, 0.9], [0, 0.6])
  const still = reduce || isLast

  return (
    <div ref={ref} className="lg:h-[112vh] lg:last:h-auto">
      <motion.article
        style={{
          ...(still ? {} : { scale }),
          ['--stick' as string]: `calc(6.5rem + ${index * 1.1}rem)`,
        }}
        className={`relative grid origin-top gap-8 p-5 sm:p-7 lg:sticky lg:top-[var(--stick)] lg:grid-cols-[1fr_1.12fr] lg:gap-12 lg:p-10 ${SURFACE}`}
      >
        <GlassRim />

        <div className="relative flex flex-col">
          <p className="flex items-center justify-between gap-4 font-mono text-xs">
            <span className="text-primary">{project.kind}</span>
            <span className="tabular-nums text-muted-foreground">
              case {pad(index + 1)} <span className="opacity-50">/ {pad(projects.length)}</span>
            </span>
          </p>
          <h3 className="mt-4 font-display text-[clamp(1.9rem,3.2vw,2.8rem)] font-bold leading-[1.02] tracking-[-0.02em]">
            {project.title}
          </h3>
          <p className="mt-4 max-w-[52ch] leading-relaxed text-muted-foreground">{project.description}</p>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {project.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5 text-sm">
                <span className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                {h}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-baseline gap-3 border-t border-white/[0.07] pt-5">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">{project.callout.label}</span>
            <span className="text-sm font-medium">{project.callout.value}</span>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-8">
            <div className="flex flex-wrap gap-1.5">
              {project.tech.map((t) => (
                <span key={t} className="rounded-md border border-white/10 bg-white/[0.02] px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
            <a
              href={project.link}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-primary/40 px-4 text-sm font-semibold text-primary transition-[background-color,color,scale] duration-300 hover:bg-primary hover:text-primary-foreground active:scale-[0.97]"
            >
              Visit live site
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="relative">
          <BrowserFrame project={project} />
        </div>

        {/* Darkens the card as the next one slides over it. */}
        {!still && (
          <motion.span
            aria-hidden="true"
            style={{ opacity: shade }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-background"
          />
        )}
      </motion.article>
    </div>
  )
}

export function Work() {
  return (
    <section id="work" className="relative isolate z-10 mx-auto max-w-7xl px-5 py-20 sm:py-28 lg:px-10">
      <div
        aria-hidden="true"
        data-swarm-ignore
        className="pointer-events-none absolute inset-x-[-10%] top-[10%] -z-10 h-[60%] bg-[radial-gradient(50%_45%_at_50%_40%,rgb(255_255_255/0.035),transparent_75%)]"
      />

      <div className="mb-12 grid items-end gap-6 sm:mb-16 lg:grid-cols-[1fr_auto]">
        <div>
          <h2 className="font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.015em] text-balance">
            Shipped and running <span className="text-muted-foreground">in the real world.</span>
          </h2>
          <p className="mt-5 max-w-[56ch] text-lg text-muted-foreground">
            Three products used by real customers, from a restaurant counter to online checkouts in two countries.
          </p>
        </div>
        <p className="font-mono text-xs text-muted-foreground lg:pb-2 lg:text-right">
          selected work
          <br className="hidden lg:block" /> <span className="text-primary">{projects.length} live, yours next</span>
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:gap-0">
        {projects.map((p, i) => (
          <StackCard key={p.slug} project={p} index={i} />
        ))}
      </div>

      {/* The next case: a quiet closing line instead of a fourth card. */}
      <a
        href="#contact"
        className={`group relative mt-6 flex flex-col items-start justify-between gap-5 overflow-hidden p-6 sm:flex-row sm:items-center sm:p-8 lg:mt-10 ${SURFACE}`}
      >
        <GlassRim />
        <span aria-hidden="true" className="absolute inset-2 rounded-[20px] border border-dashed border-white/10 transition-colors duration-500 group-hover:border-primary/35" />
        <div className="relative">
          <p className="font-mono text-xs text-muted-foreground">
            case {pad(projects.length + 1)} <span className="opacity-50">/ yours</span>
          </p>
          <p className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold leading-tight tracking-[-0.02em]">
            Your product, <span className="text-primary">next.</span>
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {site.available ? 'Booking new projects now. Tell me what you want to build.' : 'Fully booked right now, but you can still send a note for later.'}
          </p>
        </div>
        <span className="relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_30px_-8px_var(--primary)] transition-[gap] duration-300 group-hover:gap-3">
          Start a project
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </a>
    </section>
  )
}
