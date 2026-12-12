'use client'

import { useEffect, useRef, useState } from 'react'
import { SwarmEngine, type SwarmPhase } from './swarm-engine'

const SEEN_KEY = 'portfolio:intro-seen'

export function AgentSwarm() {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<SwarmPhase>('intro')

  useEffect(() => {
    const overlay = overlayRef.current
    const root = overlay?.closest<HTMLElement>('[data-swarm-root]')
    if (!overlay || !root) return
    // Whatever happens next, the page stops waiting unseen (see themeBootScript).
    const release = () => delete document.documentElement.dataset.introWait

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done')
      release()
      return
    }

    const engine = new SwarmEngine(root, overlay, {
      onPhase: setPhase,
      onProgress: () => undefined,
      onTouring: () => undefined,
      onAgents: () => undefined,
      // Finale: the theme orb flies out and turns the site lavender.
      onTourComplete: () =>
        window.dispatchEvent(new CustomEvent('portfolio:theme-request', { detail: { id: 'lavender' } })),
    })
    // The intro plays once per tab session, and never when the visitor arrives on a section
    // link (it would pull them back to the top).
    let seen = false
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === '1'
    } catch {}
    const hash = location.hash && location.hash !== '#top' ? location.hash.slice(1) : ''
    const timers: number[] = []
    const stopLanding = () => timers.forEach(clearTimeout)
    if (seen || hash) {
      setPhase('done')
      // Land on the linked section. Sections above it (the pinned Services roll, lazy media)
      // grow after load, so re-aim a few times until the visitor scrolls on their own.
      if (hash) {
        const land = () => document.getElementById(hash)?.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
        for (const ms of [0, 400, 1200, 2500]) timers.push(window.setTimeout(land, ms))
        for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown'])
          window.addEventListener(ev, stopLanding, { once: true, passive: true })
      }
    } else {
      delete document.documentElement.dataset.introSkip
      void engine.start()
    }
    release()

    return () => {
      stopLanding()
      engine.destroy()
    }
  }, [])

  useEffect(() => {
    if (phase !== 'done') return
    try {
      sessionStorage.setItem(SEEN_KEY, '1')
    } catch {}
  }, [phase])

  return (
    <>
      <div
        ref={overlayRef}
        data-swarm-ignore
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[70]"
      />
    </>
  )
}
