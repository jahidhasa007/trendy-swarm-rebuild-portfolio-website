'use client'

import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'
import type { GlassPortraitEngine, Phase } from './glass-portrait-engine'

/*
 * Wraps the hero portrait frame. When WebGL is available (and motion is allowed) the frame is
 * redrawn as thick smoked-glass shards; the original frame stays underneath, invisible, as the
 * accessible version and the fallback. Clicking the glass shatters it into a five-terms card.
 */

const TERMS: { term: string; body: string }[] = [
  { term: 'Builder', body: 'Independent. Design, code and launch, end to end, on my own.' },
  { term: 'Shipped', body: 'Three products, used by real customers every day.' },
  { term: 'Stack', body: 'Next.js, React and TypeScript, with AI-assisted work that is reviewed and tested.' },
  { term: 'Lab', body: 'An autonomous agent in active development.' },
  { term: 'Base', body: 'Your City, building for clients anywhere.' },
]

function parsePosition(pos?: string): [number, number] {
  const m = (pos ?? '50% 50%').match(/([\d.]+)%\s+([\d.]+)%/)
  return m ? [Number(m[1]) / 100, Number(m[2]) / 100] : [0.5, 0.5]
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function GlassPortrait({ children }: { children: ReactNode }) {
  const slotRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hitRef = useRef<HTMLButtonElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const engineRef = useRef<GlassPortraitEngine | null>(null)
  const [ready, setReady] = useState(false)
  // Until we know whether the glass can run, the flat frame stays hidden: showing it first and then
  // swapping to the glass looked like an old version of the card flashing on every load. It shows
  // only when the glass can't run (no photo, reduced motion, no WebGL), fails, or is too slow.
  const [flat, setFlat] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')

  useEffect(() => {
    const src = site.portrait.src
    const probe = document.createElement('canvas')
    if (
      !src ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !(probe.getContext('webgl2') || probe.getContext('webgl'))
    ) {
      setFlat(true)
      return
    }

    let cancelled = false
    // On a slow connection, show the flat frame rather than an empty card; the glass still takes
    // over once it is ready.
    const slow = window.setTimeout(() => setFlat(true), 4000)
    ;(async () => {
      const [{ createGlassPortrait }, image] = await Promise.all([
        import('./glass-portrait-engine'),
        loadImage(src),
        document.fonts?.ready,
      ])
      const slot = slotRef.current
      const host = hostRef.current
      const canvas = canvasRef.current
      if (cancelled || !slot || !host || !canvas) return
      const monoEl = slot.querySelector('.font-mono') ?? slot
      engineRef.current = createGlassPortrait({
        host,
        canvas,
        slot,
        image,
        objectPosition: parsePosition(site.portrait.position),
        text: {
          name: site.fullName,
          alias: `aka ${site.alias}`,
          chip: `${site.handle}-01 / ${site.location}`,
          footLeft: '',
          footRight: 'tap the glass',
        },
        fonts: { sans: getComputedStyle(document.body).fontFamily, mono: getComputedStyle(monoEl).fontFamily },
        onPhase: setPhase,
        onReady: () => {
          window.clearTimeout(slow)
          setReady(true)
        },
      })
    })().catch(() => {
      // Any failure shows the original frame.
      window.clearTimeout(slow)
      if (!cancelled) setFlat(true)
    })

    // The theme attribute lands in the same tick as the event; read colours a frame later.
    const onTheme = () => requestAnimationFrame(() => engineRef.current?.setTheme())
    window.addEventListener('portfolio:theme', onTheme)
    return () => {
      cancelled = true
      window.clearTimeout(slow)
      window.removeEventListener('portfolio:theme', onTheme)
      engineRef.current?.destroy()
      engineRef.current = null
      setReady(false)
    }
  }, [])

  const open = phase === 'shattering' || phase === 'shattered'

  useEffect(() => {
    if (phase === 'shattered') backRef.current?.focus({ preventScroll: true })
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') engineRef.current?.restore()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [phase, open])

  const back = () => {
    engineRef.current?.restore()
    requestAnimationFrame(() => hitRef.current?.focus({ preventScroll: true }))
  }

  return (
    <div className="relative">
      <div ref={slotRef} className={cn('transition-opacity duration-700', (ready || !flat) && 'opacity-0')}>
        {children}
      </div>

      <div
        ref={hostRef}
        aria-hidden="true"
        data-swarm-ignore
        className="pointer-events-none absolute -inset-x-[38%] -inset-y-[22%] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_13%,black_87%,transparent),linear-gradient(to_bottom,transparent,black_11%,black_89%,transparent)]"
      >
        <canvas ref={canvasRef} className="block size-full" />
      </div>

      {ready && (
        <button
          ref={hitRef}
          type="button"
          data-swarm-ignore
          onClick={() => engineRef.current?.shatter()}
          disabled={phase !== 'assembled'}
          aria-label="Break the glass portrait and read five quick facts"
          className="absolute inset-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-4 focus-visible:ring-offset-background disabled:cursor-default"
        />
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            key="terms"
            data-swarm-ignore
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 0.28, duration: 0.4 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            className="absolute inset-0 flex flex-col justify-center gap-5 px-2 sm:px-4"
          >
            <BackSliver ref={backRef} onClick={back} />
            <div>
              <h2 className="font-display text-xl font-semibold tracking-[-0.022em] text-white sm:text-2xl">
                {site.handle}, in five terms.
              </h2>
              <dl className="mt-4 grid gap-3 sm:gap-3.5">
                {TERMS.map((t) => (
                  <div key={t.term} className="text-[13px] leading-[1.65] text-white/60 sm:text-sm">
                    <dt className="inline font-semibold text-white">{t.term}</dt>
                    <span aria-hidden="true" className="text-white/40"> / </span>
                    <dd className="inline">{t.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** "← Back": a thin smoked-glass sliver that leans in 3D, wobbles idly and tips toward the pointer. */
function BackSliver({ onClick, ref }: { onClick: () => void; ref: React.Ref<HTMLButtonElement> }) {
  const [tip, setTip] = useState({ x: 0, y: 0 })
  return (
    <motion.div
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, transition: { delay: 0.3, type: 'spring', stiffness: 260, damping: 20 } }}
      exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.2 } }}
      className="w-fit origin-left [perspective:600px]"
    >
      <motion.button
        ref={ref}
        type="button"
        onClick={onClick}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setTip({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 })
        }}
        onPointerLeave={() => setTip({ x: 0, y: 0 })}
        animate={{
          rotateY: -9 + tip.x * 8,
          rotateX: 4.5 - tip.y * 8,
          rotateZ: [-1.6, 1.8, -1.6],
        }}
        transition={{
          rotateY: { type: 'spring', stiffness: 170, damping: 19 },
          rotateX: { type: 'spring', stiffness: 170, damping: 19 },
          rotateZ: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="group relative block h-14 w-36 outline-none [filter:drop-shadow(0_0_0.5px_rgb(255_255_255/0.7))_drop-shadow(0_10px_18px_rgb(0_0_0/0.6))] focus-visible:[filter:drop-shadow(0_0_1.5px_var(--primary))]"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(160deg,rgb(255_255_255/0.28),rgb(60_60_70/0.92)_18%,rgb(18_18_22/0.96)_60%,color-mix(in_oklch,var(--primary)_22%,rgb(18_18_22))_100%)] [clip-path:polygon(0%_68%,75%_0%,100%_100%,3%_83%)]"
        />
        <span className="absolute left-[51%] top-[62%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[13px] font-medium text-white transition-colors duration-200 group-hover:text-primary group-focus-visible:text-primary">
          ← Back
        </span>
      </motion.button>
    </motion.div>
  )
}
