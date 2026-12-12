'use client'

import type { Application } from '@splinetool/runtime'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const Spline = lazy(() => import('@splinetool/react-spline'))

export type SceneMode = 'live' | 'still'

interface SplineSceneProps {
  scene: string
  className?: string
  /** A pre-rendered frame of the scene, shown instead of the live 3D on slow devices. */
  still?: string
  /** Called once the scene settles on running live or showing the still. */
  onModeChange?: (mode: SceneMode) => void
}

const STILL_KEY = 'portfolio:scene-still'

/*
 * Devices that are known up front to struggle with a WebGL scene: few CPU cores, little memory,
 * or a visitor who asked to save data. They get the still frame and never download the runtime.
 */
function prefersStill() {
  try {
    if (sessionStorage.getItem(STILL_KEY) === '1') return true
  } catch {}
  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean; effectiveType?: string }
  }
  if (nav.connection?.saveData) return true
  if (nav.connection?.effectiveType && /(^|-)2g|3g/.test(nav.connection.effectiveType)) return true
  if (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) return true
  if (nav.deviceMemory && nav.deviceMemory <= 4) return true
  return false
}

/**
 * Spline scene that only runs while it is on screen and the tab is visible. Fades in once loaded.
 *
 * `app.stop()` alone is not enough: it detaches the draw callback, but the renderer's own
 * animation loop keeps ticking every frame (measured at about half a CPU core with the robot
 * scrolled far away). So the renderer loop is stopped and restarted directly as well.
 */
type Loop = { start?: () => void; stop?: () => void; _requestId?: number | null }
const rendererLoop = (app: Application): Loop | undefined =>
  (app as unknown as { _renderer?: { _animation?: Loop } })._renderer?._animation
const setRatio = (app: Application, ratio: number) =>
  (app as unknown as { _renderer?: { setPixelRatio?: (r: number) => void } })._renderer?.setPixelRatio?.(ratio)

const FLOOR = 0.75

/*
 * Adaptive resolution: start at the screen's density (capped at 1.5, retina screens gain nothing
 * visible above that on a small stage), then watch the frame rate while the scene is on screen and
 * step the resolution down until the page holds a steady frame rate. If it is still dropping
 * frames at the lowest resolution, the device cannot run it smoothly: `giveUp` is called.
 */
function tuneQuality(app: Application, visible: () => boolean, giveUp?: () => void) {
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  setRatio(app, ratio)
  let frames = 0
  let slow = 0
  let stalled = 0
  let last = 0
  let raf = 0
  let calm = 0
  let strikes = 0
  let wasVisible = false
  // Scrolling and the scene waking up after being off screen drop frames on any machine. Those
  // frames say nothing about whether the device can run the scene, so they are not counted.
  let quietUntil = 0
  const onScroll = () => {
    quietUntil = performance.now() + 450
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  const stop = () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('scroll', onScroll)
  }
  const tick = (t: number) => {
    raf = requestAnimationFrame(tick)
    const on = visible() && !document.hidden
    if (!on) {
      wasVisible = false
      last = 0
      return
    }
    if (!wasVisible) {
      wasVisible = true
      quietUntil = Math.max(quietUntil, t + 1200)
    }
    if (t < quietUntil) {
      last = 0
      return
    }
    if (last) {
      frames++
      const d = t - last
      if (d > 21) slow++
      if (d > 34) stalled++
    }
    last = t
    if (frames < 90) return
    const share = slow / frames
    const stallShare = stalled / frames
    frames = 0
    slow = 0
    stalled = 0
    if (share > 0.15 && ratio > FLOOR) {
      ratio = Math.max(FLOOR, ratio * 0.85)
      setRatio(app, ratio)
      return
    }
    // Giving up is only for devices that really cannot cope: at the lowest resolution, over a third
    // of the frames under 30fps, three windows in a row. A scene that runs at 45-50fps stays live.
    if (stallShare > 0.35 && giveUp) {
      if (++strikes >= 3) {
        stop()
        giveUp()
      }
      return
    }
    strikes = 0
    if (share <= 0.15 && ++calm >= 3) stop()
  }
  raf = requestAnimationFrame(tick)
  return stop
}

export function SplineScene({ scene, className, still, onModeChange }: SplineSceneProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<Application | null>(null)
  const visibleRef = useRef(false)
  const [ready, setReady] = useState(false)
  // null until the device check has run on the client, so the server render stays neutral.
  const [mode, setMode] = useState<SceneMode | null>(still ? null : 'live')
  // The live scene stays mounted for a moment after switching, so the still can fade in over it.
  const [liveMounted, setLiveMounted] = useState(true)
  const [stillLoaded, setStillLoaded] = useState(false)
  const untune = useRef<() => void>(() => {})
  const modeCb = useRef(onModeChange)
  modeCb.current = onModeChange
  useEffect(() => () => untune.current(), [])

  useEffect(() => {
    if (!still) return
    const m: SceneMode = prefersStill() ? 'still' : 'live'
    setMode(m)
    if (m === 'still') setLiveMounted(false)
  }, [still])

  useEffect(() => {
    if (mode) modeCb.current?.(mode)
  }, [mode])

  const sync = () => {
    const app = appRef.current
    if (!app) return
    const loop = rendererLoop(app)
    if (visibleRef.current && !document.hidden) {
      // Guard against starting a second loop on top of a running one.
      if (loop && loop._requestId == null) loop.start?.()
      app.play()
    } else {
      app.stop()
      loop?.stop?.()
    }
  }

  const switchToStill = () => {
    const app = appRef.current
    if (app) {
      app.stop()
      rendererLoop(app)?.stop?.()
    }
    appRef.current = null
    try {
      sessionStorage.setItem(STILL_KEY, '1')
    } catch {}
    setMode('still')
    window.setTimeout(() => setLiveMounted(false), 700)
  }

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      visibleRef.current = e.isIntersecting
      sync()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  const showStill = mode === 'still' && still
  const runLive = mode !== null && liveMounted

  return (
    <div ref={wrapRef} className={cn('relative', className)} data-scene-mode={mode ?? undefined}>
      {mode === 'live' && !ready && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="size-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
        </div>
      )}
      {runLive && (
        <Suspense fallback={null}>
          <Spline
            scene={scene}
            className={cn(
              'size-full transition-opacity duration-500',
              ready && mode === 'live' ? 'opacity-100' : 'opacity-0',
            )}
            onLoad={(app) => {
              appRef.current = app
              setReady(true)
              sync()
              untune.current = tuneQuality(app, () => visibleRef.current, still ? switchToStill : undefined)
            }}
          />
        </Suspense>
      )}
      {showStill && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={still}
          alt=""
          aria-hidden="true"
          decoding="async"
          draggable={false}
          onLoad={() => setStillLoaded(true)}
          className={cn(
            'pointer-events-none absolute inset-0 size-full select-none object-contain transition-opacity duration-700 motion-safe:animate-[scene-idle_7s_ease-in-out_infinite]',
            stillLoaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </div>
  )
}
