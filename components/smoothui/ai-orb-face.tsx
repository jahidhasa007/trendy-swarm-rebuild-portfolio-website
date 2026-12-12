'use client'

/*
 * AI Orb Face (after smoothui's AIOrbFace), adapted for this site.
 *
 * A small glass orb with a face. Pure CSS material (no WebGL): a blurred, colourful conic rim
 * turning inside a clipped sphere, a dark glass core, a specular highlight, and two glowing eyes.
 * Eight poses are styled in globals.css (`.ai-orb[data-state=…]`). Speaking shows a synthetic
 * waveform (no microphone).
 *
 * The eyes follow the pointer anywhere on the page. The follow is an exponential ease scaled by
 * the real frame time, so it feels the same at 60 and 144 Hz, and the loop only runs until the
 * face settles. Gaze resets when the pointer leaves the window or the tab is hidden. With reduced
 * motion there is no tracking and no gestures.
 */

import { type CSSProperties, useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import type { AIState } from './ai-core'

type Props = {
  state?: AIState
  /** Alias for `state`; wins when both are set. */
  pose?: AIState
  /** Diameter in px. */
  size?: number
  /** Follow the pointer with the eyes. */
  gaze?: boolean
  /** Close one eye in a wink, on top of any pose. */
  wink?: boolean
  className?: string
  'aria-label'?: string
}

/* Fixed looks for poses that should not follow the pointer. */
const LOOK: Partial<Record<AIState, [number, number]>> = {
  thinking: [0.55, -0.6],
  paused: [0, 0.25],
}

export function AIOrbFace({ state = 'idle', pose, size = 96, gaze = true, wink = false, className, 'aria-label': label }: Props) {
  const s = pose ?? state
  const rootRef = useRef<HTMLSpanElement>(null)
  const faceRef = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const lookRef = useRef(LOOK[s])
  lookRef.current = LOOK[s]
  const wakeRef = useRef<() => void>(() => {})

  useEffect(() => {
    const root = rootRef.current
    const face = faceRef.current
    if (!root || !face) return
    const cur = { x: 0, y: 0 }
    const tgt = { x: 0, y: 0 }
    let raf = 0
    let last = 0

    const apply = () => {
      face.style.transform = `translate3d(${(cur.x * size * 0.13).toFixed(2)}px, ${(cur.y * size * 0.11).toFixed(2)}px, 0)`
    }
    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60
      last = now
      const fixed = lookRef.current
      const tx = fixed ? fixed[0] : tgt.x
      const ty = fixed ? fixed[1] : tgt.y
      const k = 1 - Math.exp(-dt * 9)
      cur.x += (tx - cur.x) * k
      cur.y += (ty - cur.y) * k
      apply()
      if (Math.abs(tx - cur.x) + Math.abs(ty - cur.y) > 0.002) raf = requestAnimationFrame(tick)
      else {
        raf = 0
        last = 0
      }
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    wakeRef.current = wake
    const reset = () => {
      tgt.x = 0
      tgt.y = 0
      wake()
    }

    if (reduce) {
      cur.x = 0
      cur.y = 0
      apply()
      return
    }

    const onMove = (e: PointerEvent) => {
      if (!gaze) return
      const r = root.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const d = Math.hypot(dx, dy) || 1
      // Full turn of the eyes within ~260px; beyond that they keep pointing the same way.
      const m = Math.min(1, d / 260)
      tgt.x = (dx / d) * m
      tgt.y = (dy / d) * m
      wake()
    }
    const onLeave = (e: PointerEvent) => {
      if (!e.relatedTarget) reset()
    }
    const onVis = () => document.hidden && reset()

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerout', onLeave)
    document.addEventListener('visibilitychange', onVis)
    wake()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onLeave)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [gaze, reduce, size])

  // A pose with a fixed look (or leaving one) needs one nudge to travel there.
  useEffect(() => {
    if (!reduce) wakeRef.current()
  }, [s, reduce])

  return (
    <span
      ref={rootRef}
      data-state={s}
      data-wink={wink || undefined}
      data-still={reduce || undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ '--s': `${size}px` } as CSSProperties}
      className={cn('ai-orb', className)}
    >
      <span className="ai-orb-rim" />
      <span className="ai-orb-core" />
      <span ref={faceRef} className="ai-orb-face">
        <span className="ai-orb-eye" data-eye="l" />
        <span className="ai-orb-eye" data-eye="r" />
        <span className="ai-orb-mouth">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ animationDelay: `${[-0.1, -0.45, -0.2, -0.6, -0.3][i]}s` }} />
          ))}
        </span>
      </span>
      <span className="ai-orb-shine" />
    </span>
  )
}

export default AIOrbFace
