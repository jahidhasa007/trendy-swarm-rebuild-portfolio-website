'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export const PHASES = ['perceive', 'plan', 'act', 'reflect'] as const

const NODE_ANGLES = [-45, 45, 135, 225]
const TAU = Math.PI * 2

type Pulse = { born: number; strong: boolean }

/** Cheap deterministic noise so readouts and bars look alive without Math.random in render. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/**
 * NEVCHUN as an assistant HUD: a glowing faceted iris inside an almond "eye" of dots, wrapped in
 * rotating segmented rings, an equalizer ring, a radar sweep and a phase gauge.
 * The iris follows the pointer, rings lean with parallax, hover brightens everything and a
 * click fires a scan pulse. `thinking` speeds it up; `tick` advances the phase gauge.
 */
export function AgentCore({ tick, thinking }: { tick: number; thinking: boolean }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const phase = tick % PHASES.length
  const state = useRef({ thinking, phase, hover: false, pulses: [] as Pulse[], lastPhase: phase, clock: 0 })
  state.current.thinking = thinking
  state.current.phase = phase
  const [scans, setScans] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const el = wrap.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !el || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const S = state.current
    let W = 0
    let rgb = '200, 245, 66'
    let frame = 0
    let visible = true
    let t = 0
    let think = 0
    let hov = 0
    let gauge = (S.phase + 1) / PHASES.length
    let open = 1
    let nextBlink = 3
    const look = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }

    const readColor = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--primary-rgb').trim()
      if (v) rgb = v.split(/\s+/).join(', ')
    }
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      W = r.width
      canvas.width = W * dpr
      canvas.height = r.height * dpr
    }
    const clamp = (a: number) => Math.max(0, Math.min(1, a))
    const col = (a: number) => `rgba(${rgb}, ${clamp(a)})`
    const white = (a: number) => `rgba(255, 255, 255, ${clamp(a)})`

    const arc = (x: number, y: number, r: number, a0: number, a1: number, w: number, style: string) => {
      ctx.beginPath()
      ctx.arc(x, y, r, a0, a1)
      ctx.lineWidth = w
      ctx.strokeStyle = style
      ctx.stroke()
    }
    const ray = (x: number, y: number, a: number, r0: number, r1: number, w: number, style: string) => {
      ctx.beginPath()
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0)
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1)
      ctx.lineWidth = w
      ctx.strokeStyle = style
      ctx.stroke()
    }

    const draw = () => {
      const R = W / 2
      const cx = R
      const cy = R
      const k = 1 + hov * 0.3 + think * 0.35 // overall intensity
      const spin = t * (1 + think * 2.2 + hov * 0.4)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, W)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'

      // Parallax: outer layers move least, the iris most.
      const px = (d: number) => cx + look.x * d * R
      const py = (d: number) => cy + look.y * d * R

      // Ambient core glow
      const g = ctx.createRadialGradient(px(0.05), py(0.05), 0, px(0.05), py(0.05), R * 0.7)
      g.addColorStop(0, col(0.16 * k))
      g.addColorStop(1, col(0))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, W)

      // 1. Outer tick ring + cardinal notches
      {
        const x = px(0.01)
        const y = py(0.01)
        const n = 144
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + spin * 0.03
          const major = i % 12 === 0
          ray(x, y, a, R * (major ? 0.855 : 0.88), R * 0.9, major ? 1.6 : 1, col((major ? 0.6 : 0.2) * k))
        }
        for (let i = 0; i < 4; i++) ray(x, y, (i / 4) * TAU, R * 0.93, R * 0.985, 2, col(0.7 * k))
      }

      // 2. Segmented arcs (outer, slow)
      {
        const x = px(0.02)
        const y = py(0.02)
        const base = -spin * 0.12
        const segs: [number, number, number][] = [
          [0, 0.9, 0.55],
          [1.25, 0.35, 0.35],
          [1.8, 1.4, 0.5],
          [3.55, 0.25, 0.8],
          [4.05, 1.6, 0.4],
        ]
        for (const [a, len, al] of segs) arc(x, y, R * 0.82, base + a, base + a + len, 2, col(al * k))
        arc(x, y, R * 0.795, -base * 1.4, -base * 1.4 + 2.4, 1, col(0.25 * k))
      }

      // 3. Phase gauge
      {
        const x = px(0.03)
        const y = py(0.03)
        const want = (S.phase + 1) / PHASES.length
        if (want < gauge - 0.5) gauge = 0
        gauge += (want - gauge) * 0.06
        const a0 = -Math.PI / 2
        const a1 = a0 + Math.max(0.02, gauge) * TAU
        arc(x, y, R * 0.745, 0, TAU, 3, col(0.08 * k))
        arc(x, y, R * 0.745, a0, a1, 3, col(0.85 * k))
        ctx.beginPath()
        ctx.arc(x + Math.cos(a1) * R * 0.745, y + Math.sin(a1) * R * 0.745, 3.2, 0, TAU)
        ctx.fillStyle = white(0.9)
        ctx.fill()
      }

      // 4. Almond "eye" of dots, with a blink and a travelling shimmer
      {
        if (!reduce && t > nextBlink) {
          const p = (t - nextBlink) / 0.32
          open = p < 0.5 ? 1 - p * 1.8 : p < 1 ? 0.1 + (p - 0.5) * 1.8 : 1
          if (p >= 1) nextBlink = t + 3.5 + hash(t) * 4
        }
        const x = px(0.04)
        const y = py(0.04)
        const hw = R * 0.97
        const hh = R * (0.6 + think * 0.06) * open
        const n = 46
        for (const side of [-1, 1]) {
          for (let i = 0; i <= n; i++) {
            const u = i / n
            const ex = x - hw + u * hw * 2
            const ey = y + side * hh * 4 * u * (1 - u) * 0.98
            const wave = 0.5 + 0.5 * Math.sin(u * 14 - spin * 3 + (side > 0 ? 1.7 : 0))
            const edge = Math.sin(u * Math.PI)
            ctx.beginPath()
            ctx.arc(ex, ey, (1 + wave * 1.4) * (0.6 + edge * 0.6), 0, TAU)
            ctx.fillStyle = col((0.18 + wave * 0.6) * edge * k)
            ctx.fill()
          }
        }
        for (const s of [-1, 1]) {
          ctx.beginPath()
          ctx.arc(x + s * hw, y, 2.6, 0, TAU)
          ctx.fillStyle = white(0.8)
          ctx.fill()
        }
      }

      // 5. Bold segmented ring (the signature ring), counter-rotating
      {
        const x = px(0.05)
        const y = py(0.05)
        const n = 14
        const base = spin * 0.22
        for (let i = 0; i < n; i++) {
          const a = base + (i / n) * TAU
          const len = (TAU / n) * (0.62 + 0.25 * hash(i + 3))
          const lit = 0.35 + 0.55 * hash(i * 7 + Math.floor(spin * 0.8))
          arc(x, y, R * 0.6, a, a + len, R * 0.05, col(lit * 0.55 * k))
          arc(x, y, R * 0.63, a, a + len * 0.5, 1.2, white(0.25 * k))
        }
        arc(x, y, R * 0.535, 0, TAU, 1, col(0.35 * k))
      }

      // 6. Radar sweep between the inner rings
      {
        const x = px(0.06)
        const y = py(0.06)
        const a = spin * 0.9
        const r0 = R * 0.36
        const r1 = R * 0.52
        for (let i = 0; i < 18; i++) {
          const aa = a - i * 0.035
          arc(x, y, (r0 + r1) / 2, aa - 0.035, aa, r1 - r0, col(0.16 * (1 - i / 18) * k))
        }
        ctx.lineCap = 'butt'
        ray(x, y, a, r0, r1, 1.5, white(0.6 * k))
        ctx.lineCap = 'round'
      }

      // 7. Equalizer ring: radial bars that swell while thinking
      {
        const x = px(0.07)
        const y = py(0.07)
        const n = 72
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU - Math.PI / 2
          const v =
            0.25 +
            0.35 * (0.5 + 0.5 * Math.sin(i * 0.7 + spin * 4)) * (0.5 + 0.5 * Math.sin(i * 0.23 - spin * 1.3)) +
            think * 0.6 * hash(i + Math.floor(t * 12))
          ray(x, y, a, R * 0.4, R * (0.4 + 0.09 * v), 1.6, col((0.25 + v * 0.5) * k))
        }
        ctx.setLineDash([2, 5])
        arc(x, y, R * 0.37, spin * 0.3, spin * 0.3 + TAU, 1, col(0.45 * k))
        ctx.setLineDash([])
      }

      // 8. Iris: faceted crystal core that looks at the pointer
      {
        const x = px(0.12)
        const y = py(0.12)
        const ir = R * 0.27
        const ig = ctx.createRadialGradient(x, y, 0, x, y, ir)
        ig.addColorStop(0, white(0.95))
        ig.addColorStop(0.18, col(0.95))
        ig.addColorStop(0.55, col(0.35 * k))
        ig.addColorStop(1, col(0))
        ctx.fillStyle = ig
        ctx.beginPath()
        ctx.arc(x, y, ir, 0, TAU)
        ctx.fill()

        for (const [rr, rot, al] of [
          [0.2, spin * 0.4, 0.5],
          [0.15, -spin * 0.6 + 0.5, 0.4],
        ] as const) {
          ctx.beginPath()
          for (let i = 0; i < 6; i++) {
            const a = rot + (i / 6) * TAU
            const b = rot + ((i + 1) / 6) * TAU
            const vx = x + Math.cos(a) * R * rr
            const vy = y + Math.sin(a) * R * rr
            ctx.moveTo(vx, vy)
            ctx.lineTo(x + Math.cos(b) * R * rr, y + Math.sin(b) * R * rr)
            ctx.moveTo(vx, vy)
            ctx.lineTo(x + Math.cos(a + Math.PI / 6) * R * rr * 0.45, y + Math.sin(a + Math.PI / 6) * R * rr * 0.45)
          }
          ctx.lineWidth = 1
          ctx.strokeStyle = white(al * k * 0.8)
          ctx.stroke()
        }
        arc(x, y, R * 0.215, 0, TAU, 1.5, white(0.35 * k))

        const pr = R * (0.045 + 0.012 * Math.sin(t * 3) + think * 0.02)
        ctx.beginPath()
        ctx.arc(x + look.x * R * 0.03, y + look.y * R * 0.03, pr, 0, TAU)
        ctx.fillStyle = white(1)
        ctx.fill()

        const fl = ctx.createLinearGradient(x - R * 0.7, y, x + R * 0.7, y)
        fl.addColorStop(0, col(0))
        fl.addColorStop(0.5, white(0.45 * k))
        fl.addColorStop(1, col(0))
        ctx.fillStyle = fl
        ctx.fillRect(x - R * 0.7, y - 0.75, R * 1.4, 1.5)
      }

      // 9. Scan pulses (phase change and clicks)
      if (S.phase !== S.lastPhase) {
        S.lastPhase = S.phase
        S.pulses.push({ born: t, strong: false })
      }
      S.pulses = S.pulses.filter((p) => t - p.born < 1.6)
      for (const p of S.pulses) {
        const age = (t - p.born) / 1.6
        if (age < 0) continue
        const r = R * (0.27 + age * 0.68)
        arc(cx, cy, r, 0, TAU, p.strong ? 3 : 1.5, col((p.strong ? 0.9 : 0.5) * (1 - age)))
        if (p.strong) arc(cx, cy, r * 0.94, 0, TAU, 1, white(0.5 * (1 - age)))
      }

      ctx.globalCompositeOperation = 'source-over'
    }

    // Draws at 30fps (the state still steps at 60, so timing is unchanged) and stops scheduling
    // frames entirely while the HUD is off screen or the tab is hidden.
    let odd = false
    const step = () => {
      t += 1 / 60
      S.clock = t
      think += ((S.thinking ? 1 : 0) - think) * 0.05
      hov += ((S.hover ? 1 : 0) - hov) * 0.08
      look.x += (target.x - look.x) * 0.07
      look.y += (target.y - look.y) * 0.07
    }
    const loop = () => {
      frame = 0
      if (!visible || document.hidden) return
      frame = requestAnimationFrame(loop)
      step()
      odd = !odd
      if (odd) draw()
    }
    const wake = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop)
    }
    document.addEventListener('visibilitychange', wake)

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      // Tight range while hovering so the iris clearly tracks the pointer over the HUD.
      const span = (S.hover ? 1 : 3) * (r.width / 2)
      const c = (v: number) => Math.max(-1, Math.min(1, v)) * 0.6
      target.x = c((e.clientX - (r.left + r.width / 2)) / span)
      target.y = c((e.clientY - (r.top + r.height / 2)) / span)
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })

    readColor()
    resize()
    draw()
    if (!reduce) {
      io.observe(el)
      loop()
      window.addEventListener('pointermove', onMove, { passive: true })
    }
    const ro = new ResizeObserver(() => {
      resize()
      draw()
    })
    ro.observe(el)
    const onTheme = () => {
      readColor()
      if (reduce) draw()
    }
    window.addEventListener('portfolio:theme', onTheme)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', wake)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('portfolio:theme', onTheme)
    }
  }, [])

  const fire = () => {
    const now = state.current.clock
    state.current.pulses.push({ born: now, strong: true }, { born: now + 0.18, strong: false })
    setScans((n) => n + 1)
  }

  const load = Math.round(38 + hash(tick + scans) * 30 + (thinking ? 25 : 0))
  const sync = 97 + Math.round(hash(tick * 3) * 3)

  return (
    <div
      ref={wrap}
      data-swarm-block
      aria-hidden="true"
      onPointerEnter={() => (state.current.hover = true)}
      onPointerLeave={() => (state.current.hover = false)}
      onPointerDown={fire}
      className="group relative aspect-square w-full cursor-crosshair touch-pan-y select-none"
    >
      <span
        className={cn(
          'absolute inset-[14%] rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--glow)_45%,transparent),transparent_66%)] blur-3xl transition-opacity duration-700',
          thinking ? 'opacity-100' : 'opacity-50 group-hover:opacity-80',
        )}
      />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <span className="pointer-events-none absolute inset-[6%] rounded-full bg-[repeating-linear-gradient(to_bottom,color-mix(in_oklch,var(--primary)_6%,transparent)_0px,color-mix(in_oklch,var(--primary)_6%,transparent)_1px,transparent_1px,transparent_4px)] [mask-image:radial-gradient(circle,black_40%,transparent_70%)]" />

      {/* HUD frame corners */}
      {[
        'left-0 top-0 border-l border-t',
        'right-0 top-0 border-r border-t',
        'bottom-0 left-0 border-b border-l',
        'bottom-0 right-0 border-b border-r',
      ].map((c) => (
        <span key={c} className={cn('absolute size-6 border-primary/50 transition-[width,height] duration-500 group-hover:size-9', c)} />
      ))}

      {/* Readouts */}
      <div className="absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap font-mono text-[10px] text-muted-foreground">
        <span className="text-primary">agent.core</span>
        <span className="tabular-nums">sync {sync}%</span>
        <span className="hidden tabular-nums sm:inline">load {load}%</span>
      </div>
      <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-end gap-[3px]">
        {Array.from({ length: 14 }, (_, i) => (
          <span
            key={i}
            className="w-[3px] rounded-full bg-primary/70 transition-[height] duration-500"
            style={{ height: `${4 + hash(i * 5 + tick + scans) * (thinking ? 16 : 9)}px` }}
          />
        ))}
        <span className="ml-2 whitespace-nowrap font-mono text-[10px] text-muted-foreground">
          {thinking ? <span className="text-primary">processing</span> : scans > 0 ? `scan #${scans}` : 'tap to scan'}
        </span>
      </div>

      {PHASES.map((p, i) => {
        const rad = (NODE_ANGLES[i] * Math.PI) / 180
        const on = i === phase
        return (
          <span
            key={p}
            className={cn(
              'absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[10px] backdrop-blur-sm transition-[color,border-color,background-color,box-shadow] duration-500 sm:text-[11px]',
              on
                ? 'border-primary/70 bg-primary/15 text-primary shadow-[0_0_20px_-4px_var(--primary)]'
                : 'border-white/10 bg-background/60 text-muted-foreground',
            )}
            style={{ left: `${50 + 44 * Math.cos(rad)}%`, top: `${50 + 44 * Math.sin(rad)}%` }}
          >
            {String(i + 1).padStart(2, '0')} {p}
          </span>
        )
      })}
    </div>
  )
}
