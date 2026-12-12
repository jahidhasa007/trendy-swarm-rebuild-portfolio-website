'use client'

import { useEffect, useRef, useState } from 'react'
import { useTourStop } from '@/components/swarm/tour-stop'
import { cn } from '@/lib/utils'
import { lab } from '@/lib/site'

/*
 * The lab presence stage: a bust of tens of thousands of glowing dots in WebGL, wearing a
 * wraparound visor, with ear modules on both sides.
 *
 * It opens on a ring of 96 dots whose count is the real download of the model. At 100 every dot
 * leaves the ring and arcs into place, a band of light sweeps the bust once, and from then on the
 * visitor's cursor is a small light that the head turns to follow. A scanner glint crosses the
 * visor every few seconds.
 *
 * The model is fetched only when the stage comes near the viewport, the dots are built in a
 * worker, and the loop pauses while the stage is off screen. Phones get fewer dots.
 */

const RING = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * Math.PI * 2 - Math.PI / 2
  return [Math.round(92 * Math.cos(a) * 100) / 100, Math.round(92 * Math.sin(a) * 100) / 100]
})

type Phase = 'idle' | 'loading' | 'ready' | 'error'

export function DotAgent({ className }: { className?: string }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [dots, setDots] = useState(66000)
  const rootRef = useRef<HTMLDivElement>(null)
  const readyAt = useRef(0)
  // The page tour waits here until she has assembled.
  useTourStop(rootRef, (done) => {
    let timer = 0
    const check = () => {
      const at = readyAt.current
      if (!at) {
        timer = window.setTimeout(check, 150)
        return
      }
      // She reports ready a little past halfway through assembling; let her finish.
      timer = window.setTimeout(() => done(), Math.max(400, 1700 - (performance.now() - at)))
    }
    check()
    return () => clearTimeout(timer)
  })

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let engine: { dispose: () => void } | null = null
    let cancelled = false

    const start = async () => {
      io.disconnect()
      setPhase('loading')
      const { DotAgentEngine } = await import('./engine')
      if (cancelled) return
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      const total = innerWidth < 640 ? 40000 : 66000
      setDots(total)
      const e = new DotAgentEngine(
        stage,
        {
          onProgress: (p) => setProgress(p),
          onReady: () => {
            readyAt.current = performance.now()
            setPhase('ready')
          },
          onError: () => setPhase('error'),
        },
        { reduce, total },
      )
      engine = e
      e.load()
    }

    // Start when the stage is within a screen of the viewport.
    const io = new IntersectionObserver(([en]) => en.isIntersecting && start(), { rootMargin: '900px 0px' })
    io.observe(stage)
    return () => {
      cancelled = true
      io.disconnect()
      engine?.dispose()
    }
  }, [])

  const pct = Math.round(progress * 100)
  const ready = phase === 'ready'
  const failed = phase === 'error'

  return (
    <div
      ref={rootRef}
      data-swarm-block
      data-tour-stop
      data-phase={phase}
      className={cn(
        'group/agent relative isolate',
        className,
      )}
    >
      {/* WebGL stage on a transparent canvas; the edges fade out so the cropped shoulders and the
          dust never end on a hard line. */}
      <div
        ref={stageRef}
        aria-hidden="true"
        className={cn(
          'absolute inset-0 touch-pan-y [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,black_80%,transparent),linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]',
          ready ? 'cursor-none' : 'cursor-crosshair',
        )}
      />

      {/* Loader: a ring that fills with the real download, then dissolves into the bust. */}
      <div
        role="progressbar"
        aria-label="Loading the hologram"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className={cn(
          'pointer-events-none absolute inset-0 z-[2] transition-opacity delay-150 duration-500 motion-reduce:transition-none',
          ready ? 'opacity-0' : 'opacity-100',
        )}
      >
        <svg viewBox="-110 -110 220 220" className="absolute left-1/2 top-1/2 size-[220px] -translate-x-1/2 -translate-y-1/2 overflow-visible">
          {RING.map(([cx, cy], i) => {
            const on = i / 96 < progress
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={on ? 2.2 : 1.6}
                className={cn('transition-[r,fill] duration-[250ms]', on ? 'fill-foreground' : 'fill-foreground/20')}
              />
            )
          })}
        </svg>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[60%] font-mono text-[34px] tabular-nums tracking-[0.02em] text-foreground">
          {failed ? <span className="text-base">Could not load</span> : String(pct).padStart(3, '0')}
        </span>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 translate-y-[26px] whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.12em] text-foreground/50">
          {failed ? 'Refresh to try again' : `${dots.toLocaleString('en-US')} dots`}
        </span>
      </div>

      {/* Captions. */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-5 top-5 z-[3] flex items-start justify-between font-mono text-[10.5px] uppercase tracking-[0.12em] transition-[opacity,translate] duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none sm:inset-x-6 sm:top-6',
          ready ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
        )}
      >
        <span className="flex items-center gap-2 text-foreground/70">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/70" />
            <span className="relative size-1.5 rounded-full bg-primary" />
          </span>
          lab / presence
        </span>
        <span className="text-foreground/40">{dots.toLocaleString('en-US')} dots</span>
      </div>

      <div
        className={cn(
          'pointer-events-none absolute inset-x-5 bottom-5 z-[3] flex items-end justify-between gap-4 transition-[opacity,translate] delay-100 duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none sm:inset-x-6 sm:bottom-6',
          ready ? 'translate-y-0 opacity-100' : 'translate-y-2.5 opacity-0',
        )}
      >
        <div>
          <p className="font-display text-2xl font-bold leading-none tracking-[0.04em] sm:text-[28px]">{lab.title}</p>
          <p className="mt-2 text-sm text-muted-foreground">An agent with presence.</p>
        </div>
        <p className="text-right font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.12em] text-foreground/45">
          <span className="hidden sm:inline">Move the light</span>
          <span className="sm:hidden">Touch to light</span>
          <br />
          <span className="text-primary/80">v0.2 / training</span>
        </p>
      </div>
    </div>
  )
}
