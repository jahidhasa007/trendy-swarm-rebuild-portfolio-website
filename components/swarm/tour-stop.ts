'use client'

import { type RefObject, useEffect, useRef } from 'react'

/** Called by a tour stop when its moment is over; `takeOver` ends the tour (the visitor stepped in). */
export type TourDone = (takeOver?: boolean) => void

/**
 * Makes an element (marked `data-tour-stop`) a place where the page tour pauses. When the tour
 * arrives it calls `onStop`, then waits until `done` is called. `onStop` may return a cleanup.
 */
export function useTourStop(ref: RefObject<HTMLElement | null>, onStop: (done: TourDone) => (() => void) | void) {
  const cb = useRef(onStop)
  cb.current = onStop
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let cleanup: (() => void) | void
    const handler = (e: Event) => {
      cleanup?.()
      cleanup = cb.current((e as CustomEvent<{ done: TourDone }>).detail.done)
    }
    el.addEventListener('portfolio:tour-stop', handler)
    return () => {
      el.removeEventListener('portfolio:tour-stop', handler)
      cleanup?.()
    }
  }, [ref])
}
