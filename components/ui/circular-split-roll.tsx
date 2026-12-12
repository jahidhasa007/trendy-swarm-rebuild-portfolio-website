'use client'

/**
 * CircularSplitRoll (21st.dev): titles ride one circle, pictures ride another, and both turn
 * with scroll so the focused pair meets in the middle of a pinned stage.
 *
 * Changes from the source, for this site:
 * - Desktop only (1026px and up, motion allowed). Below that, or with reduced motion, the
 *   `fallback` node renders instead; the source pinned a hidden stage between 769 and 1025px,
 *   which left a tall blank gap. The switch is pure CSS (`min-[1026px]` + `motion-*`), so
 *   there is no hydration flash.
 * - Scroll length is tied to the item count (one short beat per item) instead of 100% of the
 *   viewport per item, which made 10 items cost ten screens.
 * - Short lists are repeated around the ring so it never looks empty. Copies sit half a turn
 *   apart, so a copy is never on screen with its original, and each real item passes focus once.
 * - Item 0 starts in focus and the last item ends in focus, with a small hold at both ends.
 * - Nodes are centred with xPercent/yPercent instead of a zero-width box.
 * - Each node gets a `--f` focus value (0 to 1): titles show their one-line body, and the
 *   focused picture gets a theme-coloured ring. A counter and progress line track the item.
 * - Landscape cards for screenshots, a theme surface instead of #f5f2eb, lazy images, no base64.
 * - GSAP is registered inside the effect, not at module load.
 */

import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { cn } from '@/lib/utils'

export type RollItem = {
  id: string
  title: string
  body?: string
  /** A picture, or `visual` for a live node drawn in its place. */
  image?: string
  visual?: ReactNode
  alt: string
  /** object-position for the picture */
  position?: string
}

type Props = {
  items: RollItem[]
  /** Rendered instead of the roll on small screens and with reduced motion. */
  fallback: ReactNode
  /** Accessible name for the pinned stage region. */
  label?: string
  radius?: number
  cardWidth?: number
  cardHeight?: number
  /** Viewport heights of scroll per item change. */
  beat?: number
  scrub?: number
  className?: string
}

const MIN_RING = 10
const DESKTOP = 1200
/* Where on the ring a node is in focus (fraction of a turn), for both circles. */
const FOCUS = 0.75
const HOLD = 0.06

const wrap = (v: number) => ((v % 1) + 1) % 1
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/* Sharpen a -1..1 depth into a 0..1 focus that only rises near the front. */
const shape = (depth: number, start: number, power: number) =>
  Math.pow(clamp01(((depth + 1) / 2 - start) / (1 - start)), power)

export function CircularSplitRoll({
  items,
  fallback,
  label = 'Showcase',
  radius = 500,
  cardWidth = 380,
  cardHeight = 250,
  beat = 0.7,
  scrub = 1,
  className,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const countRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const meterRef = useRef<HTMLDivElement>(null)

  const n = items.length
  const ring = useMemo(() => {
    const copies = Math.max(1, Math.ceil(MIN_RING / Math.max(n, 1)))
    return Array.from({ length: n * copies }, (_, i) => ({ ...items[i % n], key: `${items[i % n].id}-${i}`, real: i % n }))
  }, [items, n])

  /* Live visuals (CSS keyframes and SVG SMIL) only run while the stage is on screen. */
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const set = (on: boolean) => {
      stage.toggleAttribute('data-paused', !on)
      // A card the roll has parked off screen stays paused.
      stage.querySelectorAll('svg').forEach((s) => (on && !s.closest('[data-roll-card][data-paused],[data-roll-title][data-paused]') ? s.unpauseAnimations() : s.pauseAnimations()))
    }
    set(false)
    const io = new IntersectionObserver(([e]) => set(e.isIntersecting && !document.hidden))
    io.observe(stage)
    return () => io.disconnect()
  }, [ring])

  useEffect(() => {
    const root = rootRef.current
    const stage = stageRef.current
    if (!root || !stage || n < 2) return

    let cancelled = false
    let cleanup = () => {}

    ;(async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      if (cancelled) return
      gsap.registerPlugin(ScrollTrigger)

      const mm = gsap.matchMedia()
      mm.add('(min-width: 1026px) and (prefers-reduced-motion: no-preference)', () => {
        const left = Array.from(root.querySelectorAll<HTMLElement>('[data-roll-title]'))
        const right = Array.from(root.querySelectorAll<HTMLElement>('[data-roll-card]'))
        const total = ring.length
        let last = 0
        let shown = -1
        /* Per-node cache, so each frame only writes what changed. Nodes on the far side of a
           circle sit off screen: they are hidden and their live visual is paused. */
        const fLeft = new Array<string>(total).fill('')
        const fRight = new Array<string>(total).fill('')
        const hidL = new Array<boolean>(total).fill(false)
        const hidR = new Array<boolean>(total).fill(false)
        const hide = (el: HTMLElement, off: boolean) => {
          el.style.visibility = off ? 'hidden' : ''
          el.toggleAttribute('data-paused', off)
          el.querySelectorAll('svg').forEach((svg) => (off ? svg.pauseAnimations() : svg.unpauseAnimations()))
        }

        const render = (raw: number) => {
          last = raw
          const p = clamp01((raw - HOLD) / (1 - HOLD * 2))
          const turn = (p * (n - 1)) / total
          const factor = Math.min(1, window.innerWidth / DESKTOP)
          const r = radius * factor
          root.style.setProperty('--card-w', `${cardWidth * factor}px`)
          root.style.setProperty('--card-h', `${cardHeight * factor}px`)

          let best = 0
          let bestF = -1
          for (let i = 0; i < total; i++) {
            const lp = wrap(i / total - turn + FOCUS)

            const a = Math.PI + lp * Math.PI * 2
            const ft = shape(Math.sin(a), 0.42, 2.6)
            gsap.set(left[i], {
              x: Math.sin(a) * r,
              y: Math.cos(a) * r,
              xPercent: -50,
              yPercent: -50,
              scale: lerp(0.62, 1, ft),
              opacity: lerp(0.16, 1, ft),
              zIndex: Math.round(lerp(1, 30, ft)),
            })
            const fl = ft.toFixed(2)
            if (fl !== fLeft[i]) {
              fLeft[i] = fl
              left[i].style.setProperty('--f', fl)
            }
            const offL = Math.sin(a) < -0.45
            if (offL !== hidL[i]) {
              hidL[i] = offL
              hide(left[i], offL)
            }

            const b = lp * Math.PI * 2
            const fi = shape(-Math.sin(b), 0.45, 3.2)
            gsap.set(right[i], {
              x: Math.sin(b) * r,
              y: Math.cos(b) * r,
              xPercent: -50,
              yPercent: -50,
              scale: lerp(0.56, 1, fi),
              opacity: lerp(0.12, 1, fi),
              zIndex: Math.round(lerp(1, 40, fi)),
            })
            const fr = fi.toFixed(2)
            if (fr !== fRight[i]) {
              fRight[i] = fr
              right[i].style.setProperty('--f', fr)
            }
            const offR = -Math.sin(b) < -0.45
            if (offR !== hidR[i]) {
              hidR[i] = offR
              hide(right[i], offR)
            }
            if (fi > bestF) {
              bestF = fi
              best = i
            }
          }

          const idx = ring[best].real
          if (idx !== shown && countRef.current) {
            shown = idx
            countRef.current.textContent = String(idx + 1).padStart(2, '0')
          }
          if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
          // The counter and "scroll" hint go once the roll is done, so they do not ride up over the next block.
          if (meterRef.current) meterRef.current.style.opacity = raw > 0.97 ? '0' : ''
        }

        render(0)

        const st = ScrollTrigger.create({
          trigger: root,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * (beat * (n - 1) + 0.5))}`,
          pin: stage,
          scrub,
          invalidateOnRefresh: true,
          onUpdate: (self) => render(self.progress),
          onRefresh: () => render(last),
        })

        /* Images and sections above can change height after load. */
        let refreshTimer = 0
        const ro = new ResizeObserver(() => {
          window.clearTimeout(refreshTimer)
          refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
        })
        ro.observe(document.body)

        return () => {
          window.clearTimeout(refreshTimer)
          ro.disconnect()
          st.kill()
        }
      })
      cleanup = () => mm.revert()
    })()

    return () => {
      cancelled = true
      cleanup()
    }
  }, [ring, n, radius, cardWidth, cardHeight, beat, scrub])

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      <div
        ref={stageRef}
        role="region"
        aria-label={label}
        data-swarm-ignore
        className="relative hidden h-[100dvh] w-full overflow-hidden min-[1026px]:motion-safe:block"
      >
        {/* Both circles fade out at the top and bottom of the stage, so titles and cards cut by its
            edges never show as broken strips while the stage scrolls away. The mask sits on a
            full-size layer: on the half-width circles it would also cut titles off at the sides. */}
        <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_72%,transparent_90%)]">
          {/* Title circle, centred off to the left so its right edge sweeps the middle. */}
          <div className="absolute inset-y-0 left-0 w-1/2 translate-x-[calc(5vw-500px)]">
            <div className="absolute left-1/2 top-1/2">
              {ring.map((it) => (
                <div
                  key={it.key}
                  data-roll-title
                  aria-hidden={it.real !== ring.indexOf(it) || undefined}
                  className="absolute left-0 top-0 w-[26rem] opacity-0 will-change-[transform,opacity]"
                >
                  <p className="font-mono text-xs text-primary">{String(it.real + 1).padStart(2, '0')}</p>
                  <h3 className="mt-2 whitespace-nowrap font-display text-[clamp(30px,2.9vw,50px)] font-bold leading-[1.05] tracking-[-0.025em]">
                    {it.title}
                  </h3>
                  {it.body && (
                    <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-muted-foreground opacity-[calc((var(--f,0)-0.6)*2.5)]">
                      {it.body}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Picture circle, centred off to the right. */}
          <div className="absolute inset-y-0 right-0 w-1/2 translate-x-[calc(500px-5vw)]">
            <div className="absolute left-1/2 top-1/2">
              {ring.map((it) => (
                <div
                  key={it.key}
                  data-roll-card
                  className="absolute left-0 top-0 h-[var(--card-h,250px)] w-[var(--card-w,380px)] opacity-0 will-change-[transform,opacity]"
                >
                  <div className="relative size-full overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7),0_8px_20px_-8px_rgb(0_0_0/0.5)]">
                    {it.visual ? (
                      <div className="pointer-events-none absolute inset-0 select-none">{it.visual}</div>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={it.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        style={{ objectPosition: it.position }}
                        className="pointer-events-none absolute inset-0 size-full select-none object-cover"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl border border-primary/60 shadow-[inset_0_0_30px_-10px_var(--primary)] opacity-[var(--f,0)]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          ref={meterRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-24 bottom-8 flex items-center gap-4 font-mono text-xs text-muted-foreground transition-opacity duration-500"
        >
          <span>
            <span ref={countRef} className="text-primary">01</span> / {String(n).padStart(2, '0')}
          </span>
          <span className="relative h-px flex-1 overflow-hidden bg-white/10">
            <span ref={barRef} className="absolute inset-0 origin-left scale-x-0 bg-primary" />
          </span>
          <span>scroll</span>
        </div>
      </div>

      <div className="min-[1026px]:motion-safe:hidden">{fallback}</div>
    </div>
  )
}

export default CircularSplitRoll
