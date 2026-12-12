'use client'

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'

/*
 * Card Deal: cards dealt into a grid on the wind as you scroll. Adapted for this portfolio:
 * - the light, its ink and the shading come from theme tokens by default;
 * - the filled copy of a face also gets --deal-wash and --deal-grad, so image cards can tint their photo;
 * - cards may carry an `href`: once a card has landed, a real link sits over it (hover ring, focus ring,
 *   keyboard reachable). The animated layer itself stays aria-hidden;
 * - no pinned screen: the grid sits in the normal page flow, and each card flies in as its own cell scrolls
 *   into view (and flies back out when you scroll up), so the page scrolls at its normal speed;
 * - no pointer-following light;
 * - the stage is skipped by the site's swarm build animation.
 */

export type DealCard = {
  /** The card's face. It fills the card; size type with container units (cqw). Colour it with var(--deal-bg),
   *  var(--deal-ink), var(--deal-mute), var(--deal-wash) and var(--deal-grad), with your own fallbacks. */
  content: ReactNode
  /** What screen readers hear for this card. */
  label: string
  /** Optional link, active once the card has landed. */
  href?: string
  external?: boolean
}

type Props = {
  cards: DealCard[]
  columns?: number
  /** Card height as a share of its width. */
  aspect?: number
  radius?: number
  /** Widest the grid gets, in px. */
  maxWidth?: number
  tint?: string
  tintInk?: string
  shade?: string
  curl?: number
  /** Share of the viewport a card's cell travels (from the bottom edge up) while its card flies in. */
  travel?: number
  /** Content above the grid, e.g. the section heading. */
  children?: ReactNode
  className?: string
  id?: string
}

const SEG = 24
const HALF = SEG / 2
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

function Face({ card }: { card: DealCard }) {
  return (
    <>
      <div className="absolute inset-0">{card.content}</div>
      <div
        className="absolute inset-0"
        style={{
          ['--deal-bg' as string]: 'var(--tint)',
          ['--deal-ink' as string]: 'var(--tint-ink)',
          ['--deal-mute' as string]: 'color-mix(in srgb, var(--tint-ink) 72%, transparent)',
          ['--deal-wash' as string]: 'color-mix(in srgb, var(--tint) 86%, transparent)',
          ['--deal-grad' as string]: 'transparent',
          maskImage:
            'radial-gradient(circle at 100% 0%, #000 calc(var(--fill) * 150% - 40%), transparent calc(var(--fill) * 150%))',
          WebkitMaskImage:
            'radial-gradient(circle at 100% 0%, #000 calc(var(--fill) * 150% - 40%), transparent calc(var(--fill) * 150%))',
        }}
      >
        {card.content}
      </div>
      <span className="pointer-events-none absolute inset-0" style={{ background: 'var(--shade)', opacity: 'var(--sh)' }} />
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(270deg, var(--shade), transparent 45%)', opacity: 'var(--edge-r)' }}
      />
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(90deg, var(--shade), transparent 45%)', opacity: 'var(--edge-l)' }}
      />
    </>
  )
}

function Strip({ card, side, k }: { card: DealCard; side: 1 | -1; k: number }) {
  const a = side > 0 ? 0.5 + k / SEG : 0.5 - (k + 1) / SEG
  const b = 1 - a - 1 / SEG
  const pct = (v: number) => `calc(${(v * 100).toFixed(3)}% - 1px)`
  const turn =
    side > 0
      ? `rotateY(calc(var(--r) * ${k === 0 ? 0.5 : 1}deg))`
      : `rotateY(calc(var(--l) * ${k === 0 ? -0.5 : -1}deg))`
  return (
    <div
      className="absolute top-0 h-full [transform-style:preserve-3d]"
      style={{
        width: k === 0 ? `${100 / SEG}%` : '100%',
        ...(side > 0
          ? { left: k === 0 ? '50%' : '100%', transformOrigin: '0 50%' }
          : { right: k === 0 ? '50%' : '100%', transformOrigin: '100% 50%' }),
        transform: turn,
      }}
    >
      <div
        className="absolute top-0 h-full overflow-hidden"
        style={{
          left: `${(-a * SEG * 100).toFixed(3)}%`,
          width: `${SEG * 100}%`,
          borderRadius: 'var(--radius)',
          clipPath: `inset(0 ${pct(b)} 0 ${pct(a)})`,
        }}
      >
        <Face card={card} />
      </div>
      {k + 1 < HALF && (
        <div className="absolute inset-0 [transform-style:preserve-3d]">
          <Strip card={card} side={side} k={k + 1} />
        </div>
      )}
    </div>
  )
}

export function CardDeal({
  cards,
  columns = 2,
  aspect = 0.6,
  radius = 24,
  maxWidth = 1100,
  tint = 'var(--primary)',
  tintInk = 'var(--primary-foreground)',
  shade = 'var(--background)',
  curl = 100,
  travel = 0.4,
  children,
  className = '',
  id,
}: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const settings = useRef({ columns, aspect, maxWidth, curl, travel })
  useEffect(() => {
    settings.current = { columns, aspect, maxWidth, curl, travel }
  })

  useEffect(() => {
    const pane = stage.current!
    const els = [...pane.querySelectorAll<HTMLDivElement>('[data-card]')]
    const hits = [...pane.querySelectorAll<HTMLAnchorElement>('[data-hit]')]
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const n = els.length
    let raf = 0
    let then = performance.now()
    let W = 0
    let size = { w: 0, h: 0 }
    let grid: { x: number; y: number; top: number }[] = []
    let side: number[] = []
    const cur = els.map(() => -1)

    const layout = () => {
      W = pane.clientWidth
      const { columns, aspect, maxWidth } = settings.current
      const phone = W < 640
      const cols = phone ? 1 : Math.min(columns, n)
      const rows = Math.ceil(n / cols)
      const gap = phone ? 14 : Math.min(22, Math.max(12, W * 0.014))
      const availW = Math.min(W, maxWidth)
      const w = phone ? Math.min(availW, 520) : (availW - gap * (cols - 1)) / cols
      size = { w, h: w * aspect }
      const totalW = cols * w + (cols - 1) * gap
      const totalH = rows * size.h + (rows - 1) * gap
      side = els.map((_, i) => (cols === 1 ? (i % 2 ? 1 : -1) : i % cols < cols / 2 ? -1 : 1))
      grid = els.map((_, i) => {
        const r = Math.floor(i / cols)
        const c = i % cols
        const top = r * (size.h + gap)
        return { x: -totalW / 2 + c * (w + gap) + w / 2, y: top + size.h / 2, top }
      })
      for (const el of [...els, ...hits]) {
        el.style.width = `${w}px`
        el.style.height = `${size.h}px`
        el.style.margin = `${-size.h / 2}px 0 0 ${-w / 2}px`
      }
      pane.style.height = `${Math.round(totalH)}px`
      pane.style.perspective = `${Math.max(900, W * 1.1)}px`
    }

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000)
      then = now
      const { curl, travel } = settings.current
      const vh = innerHeight
      const top = pane.getBoundingClientRect().top
      const ease = 1 - Math.exp(-dt * 9)
      let moving = false

      els.forEach((el, i) => {
        const g = grid[i]
        const s = side[i]
        // 0 while the cell is below the fold, 1 once its top has risen `travel` of the screen.
        const target = reduced ? 1 : clamp((vh - (top + g.top)) / (vh * travel))
        cur[i] = cur[i] < 0 ? target : cur[i] + (target - cur[i]) * ease
        if (Math.abs(target - cur[i]) > 1e-4) moving = true
        else cur[i] = target
        const t = cur[i]

        const e = 1 - (1 - t) ** 1.45
        const u = 1 - e
        const from = { x: g.x + s * W * 0.18, y: g.y + vh * 0.34 }
        const via = { x: g.x + s * W * 0.03, y: g.y + vh * 0.12 }
        const x = u * u * from.x + 2 * u * e * via.x + e * e * g.x
        const y = u * u * from.y + 2 * u * e * via.y + e * e * g.y
        const z = Math.sin(Math.PI * t) * 140
        const v = (1 - t) ** 1.5
        const rx = 28 * v
        const ry = -s * 62 * v ** 1.3
        const rz = -s * 58 * v ** 1.2
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`
        el.style.visibility = t <= 0.001 ? 'hidden' : 'visible'
        el.style.opacity = smooth(clamp(t / 0.18)).toFixed(3)

        const bend = reduced ? 0 : curl * (1 - t) ** 1.2
        const inner = bend / HALF
        const outer = (bend * 0.08) / HALF
        const flat = bend < 0.25
        ;(el.children[0] as HTMLElement).style.visibility = flat ? 'hidden' : ''
        ;(el.children[1] as HTMLElement).style.visibility = flat ? '' : 'hidden'
        el.style.setProperty('--r', (s < 0 ? inner : outer).toFixed(3))
        el.style.setProperty('--l', (s < 0 ? outer : inner).toFixed(3))
        const face = Math.cos((ry * Math.PI) / 180) * Math.cos((rx * Math.PI) / 180)
        el.style.setProperty('--sh', (0.35 * (1 - face * face)).toFixed(3))
        const edge = Math.min(0.32, bend / 320).toFixed(3)
        el.style.setProperty('--edge-r', s < 0 ? edge : '0')
        el.style.setProperty('--edge-l', s < 0 ? '0' : edge)
        // Lit while it flies, draining back to plain as it settles into its cell.
        el.style.setProperty('--fill', (reduced ? 0 : smooth(clamp(t / 0.5)) * (1 - smooth(clamp((t - 0.8) / 0.2)))).toFixed(3))

        const hit = hits.find((h) => h.dataset.i === String(i))
        if (hit) {
          hit.style.transform = `translate3d(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px, 0)`
          hit.style.visibility = t >= 0.999 ? 'visible' : 'hidden'
        }
      })

      if (visible && moving) raf = requestAnimationFrame(frame)
      else running = false
    }

    let running = false
    let visible = true
    const wake = () => {
      if (running || !visible) return
      running = true
      then = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        wake()
      },
      { rootMargin: '200px 0px' },
    )
    io.observe(pane)
    addEventListener('scroll', wake, { passive: true })
    addEventListener('resize', wake)

    layout()
    const ro = new ResizeObserver(() => {
      layout()
      wake()
    })
    ro.observe(pane)
    wake()

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      removeEventListener('scroll', wake)
      removeEventListener('resize', wake)
      ro.disconnect()
    }
  }, [cards.length])

  return (
    <section id={id} className={`relative ${className}`}>
      {children}
      <div
        ref={stage}
        data-swarm-block
        className="relative w-full"
        style={
          {
            '--tint': tint,
            '--tint-ink': tintInk,
            '--shade': shade,
            '--radius': `${radius}px`,
          } as CSSProperties
        }
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-0 w-0 [transform-style:preserve-3d]" aria-hidden="true">
          {cards.map((card, i) => (
            <div
              key={i}
              data-card
              className="absolute left-0 top-0 will-change-transform [transform-style:preserve-3d]"
              style={{ visibility: 'hidden' }}
            >
              <div data-strips className="absolute inset-0 [transform-style:preserve-3d]">
                <Strip card={card} side={1} k={0} />
                <Strip card={card} side={-1} k={0} />
              </div>
              <div data-flat className="absolute inset-0 overflow-hidden" style={{ borderRadius: 'var(--radius)', visibility: 'hidden' }}>
                <Face card={card} />
              </div>
            </div>
          ))}
        </div>
        {/* Real links over the landed cards. */}
        <div className="absolute left-1/2 top-0 h-0 w-0">
          {cards.map((card, i) =>
            card.href ? (
              <a
                key={i}
                data-hit
                data-i={i}
                href={card.href}
                aria-label={card.label}
                {...(card.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                className="absolute left-0 top-0 rounded-[var(--radius)] outline-none ring-1 ring-inset ring-white/10 transition-[box-shadow,background-color] duration-300 hover:bg-white/[0.03] hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--tint)_70%,transparent),0_0_44px_-10px_var(--tint)] focus-visible:shadow-[inset_0_0_0_2px_var(--tint),0_0_44px_-10px_var(--tint)]"
                style={{ visibility: 'hidden' }}
              />
            ) : null,
          )}
        </div>
        <ul className="sr-only">
          {cards.map((c, i) => (c.href ? null : <li key={i}>{c.label}</li>))}
        </ul>
      </div>
    </section>
  )
}

export default CardDeal
