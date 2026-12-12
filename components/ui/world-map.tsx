'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import mapData from '@/lib/world-map-data.json'
import { cn } from '@/lib/utils'

/*
 * World map with animated connection arcs, adapted from Aceternity UI's World Map.
 * The dotted base is pre-rendered by scripts/build-world-map.cjs into /world-dots.svg
 * (about 100 KB, cached) instead of building a 590 KB SVG in the browser on every render.
 */

type Pin = { x: number; y: number }
type City = keyof typeof mapData.pins

export type MapDot = {
  start: { city: City; label?: string; sub?: string }
  end: { city: City; label?: string; sub?: string }
  /** Live routes draw solid and carry a traveling signal; the rest are faint "reach" arcs. */
  live?: boolean
}

/** A label pinned to a city. `place` is the corner the label sits toward; `hub` keeps it on phones. */
export type MapLabel = {
  city: City
  label: string
  sub?: string
  place?: 'above-left' | 'above-right' | 'below-left' | 'below-right'
  hub?: boolean
}

const PLACE: Record<NonNullable<MapLabel['place']>, string> = {
  'above-left': 'translate(calc(-100% - 10px), calc(-100% - 6px))',
  'above-right': 'translate(10px, calc(-100% - 6px))',
  'below-left': 'translate(calc(-100% + 8px), 12px)',
  'below-right': 'translate(-8px, 12px)',
}

const { width: W, height: H, pins } = mapData as { width: number; height: number; pins: Record<City, Pin> }
const K = W / 800 // the source is tuned for an 800-wide viewBox; scale its sizes to ours
const R = K * 1.8 // this map renders smaller than the source, so points are drawn a bit larger

const curve = (a: Pin, b: Pin) => {
  const midX = (a.x + b.x) / 2
  const midY = Math.min(a.y, b.y) - 50 * K * (Math.hypot(b.x - a.x, b.y - a.y) > 40 ? 1 : 0.45)
  return `M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`
}

function Point({ p, live, reduce, delay }: { p: Pin; live?: boolean; reduce: boolean | null; delay: number }) {
  return (
    <g>
      <circle cx={p.x} cy={p.y} r={(live ? 2.4 : 1.7) * R} style={{ fill: live ? 'var(--primary)' : 'color-mix(in oklch, var(--primary) 70%, white)' }} />
      {!reduce && (
        <circle cx={p.x} cy={p.y} r={2 * R} opacity="0.5" style={{ fill: 'var(--primary)' }}>
          <animate attributeName="r" from={2 * R} to={(live ? 9 : 6) * R} dur="1.5s" begin={`${delay}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" from="0.5" to="0" dur="1.5s" begin={`${delay}s`} repeatCount="indefinite" />
        </circle>
      )}
    </g>
  )
}

export function WorldMap({ dots = [], labels: pinned }: { dots?: MapDot[]; labels?: MapLabel[] }) {
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)

  // The pulsing dots and travelling signal are SVG (SMIL) animations, which keep repainting even
  // off screen. Pause them whenever the map is out of view.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    svg.pauseAnimations()
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()), {
      rootMargin: '100px 0px',
    })
    io.observe(svg)
    return () => io.disconnect()
  }, [])
  // Labels given directly win; otherwise they come from the routes, first one up-left, the rest below.
  const labels: MapLabel[] = pinned ?? []
  if (!pinned) {
    const seen = new Set<City>()
    for (const d of dots) {
      for (const end of [d.start, d.end]) {
        if (!end.label || seen.has(end.city)) continue
        seen.add(end.city)
        labels.push({ city: end.city, label: end.label, sub: end.sub, place: seen.size === 1 ? 'above-left' : 'below-left', hub: true })
      }
    }
  }

  return (
    <div className="relative w-full font-sans" style={{ aspectRatio: `${W} / ${H}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/world-dots.svg"
        className="pointer-events-none size-full select-none [mask-image:linear-gradient(to_bottom,transparent,white_10%,white_90%,transparent)]"
        alt=""
        height="495"
        width="1056"
        decoding="async"
        draggable={false}
      />
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 size-full select-none overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${gid}-path`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="5%" style={{ stopColor: 'var(--primary)' }} stopOpacity="1" />
            <stop offset="95%" style={{ stopColor: 'var(--primary)' }} stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>

        {dots.map((dot, i) => {
          const d = curve(pins[dot.start.city], pins[dot.end.city])
          return (
            <g key={`path-${i}`}>
              <motion.path
                d={d}
                fill="none"
                stroke={`url(#${gid}-path)`}
                strokeWidth={dot.live ? 2 : 1.2}
                strokeOpacity={dot.live ? 1 : 0.6}
                vectorEffect="non-scaling-stroke"
                initial={reduce ? false : { pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 1, delay: 0.25 * i, ease: 'easeOut' }}
              />
              {dot.live && !reduce && (
                <circle r={2.4 * R} style={{ fill: 'white' }}>
                  <animateMotion dur="2.4s" begin={`${1 + (i % 4) * 0.6}s`} repeatCount="indefinite" path={d} />
                </circle>
              )}
            </g>
          )
        })}

        {dots.map((dot, i) => (
          <g key={`points-${i}`}>
            <Point p={pins[dot.start.city]} live={dot.live} reduce={reduce} delay={0} />
            <Point p={pins[dot.end.city]} live={dot.live} reduce={reduce} delay={0.4 + (i % 3) * 0.3} />
          </g>
        ))}
      </svg>

      {labels.map((l) => {
        const p = pins[l.city]
        return (
          <span
            key={l.city}
            className={cn(
              'absolute whitespace-nowrap rounded-md border bg-background/95 px-2 py-1 font-mono text-[10px] leading-tight shadow-[0_6px_18px_-6px_rgb(0_0_0/0.8)]',
              l.hub ? 'border-primary/60' : 'border-white/10 max-sm:hidden',
            )}
            style={{
              left: `${(p.x / W) * 100}%`,
              top: `${(p.y / H) * 100}%`,
              transform: PLACE[l.place ?? 'below-left'],
            }}
          >
            <span className="block text-foreground">{l.label}</span>
            {l.sub && <span className="block text-muted-foreground">{l.sub}</span>}
          </span>
        )
      })}
    </div>
  )
}
