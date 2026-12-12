'use client'

import { VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { lab } from '@/lib/site'
import { cn } from '@/lib/utils'

/*
 * NEVCHUN's signal clip, shown under the field notes. It fades in once it can play and its edges
 * dissolve into the page.
 *
 * It plays muted. The sound button turns sound on; browsers refuse audio before the visitor has
 * interacted with the page, so if that is refused the clip carries on muted and the sound comes in
 * on the visitor's next click, tap or key press. The button shows what is actually heard. It loads
 * only near the viewport and plays only while on screen, so sound never carries on after you scroll
 * away. With reduced motion it waits on the poster until the button is pressed.
 *
 * The source is 1280 x 720, so the clip is kept narrower than that and is never stretched.
 */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const

export function NevchunClip({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  // Muted until the visitor asks for sound.
  const wantSound = useRef(false)
  const pressed = useRef(false)
  const sync = useRef<() => void>(() => {})
  const [shown, setShown] = useState(false)
  // What the visitor actually hears, not just what was asked for.
  const [audible, setAudible] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let near = false
    let onScreen = false
    let tries = 0

    const listen = (on: boolean) => {
      for (const g of GESTURES) {
        if (on) window.addEventListener(g, unlock, { capture: true, passive: true })
        else window.removeEventListener(g, unlock, { capture: true })
      }
    }
    // First interaction anywhere on the page: the browser now allows sound.
    const unlock = () => {
      listen(false)
      if (wantSound.current) v.muted = false
      run()
    }

    sync.current = () => {
      if (!near) return
      const autoplay = !reduce || pressed.current
      if (!(onScreen && !document.hidden && autoplay)) {
        v.pause()
        return
      }
      const attempt = ++tries
      v.muted = !wantSound.current
      v.play().catch(() => {
        if (attempt !== tries || v.muted) return
        // Sound refused before any interaction: carry on muted, and wait for one.
        v.muted = true
        setAudible(false)
        listen(true)
        v.play().catch(() => {})
      })
    }
    const run = () => sync.current()

    const loader = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || near) return
        near = true
        loader.disconnect()
        v.preload = 'auto'
        v.load()
        run()
      },
      { rootMargin: '800px 0px' },
    )
    const viewer = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting
        run()
      },
      { threshold: 0.25 },
    )
    const onPlaying = () => setShown(true)
    const onAudio = () => setAudible(!v.paused && !v.muted)

    loader.observe(v)
    viewer.observe(v)
    v.addEventListener('playing', onPlaying)
    for (const ev of ['playing', 'pause', 'volumechange']) v.addEventListener(ev, onAudio)
    document.addEventListener('visibilitychange', run)
    if (reduce) setShown(true)
    return () => {
      listen(false)
      loader.disconnect()
      viewer.disconnect()
      v.removeEventListener('playing', onPlaying)
      for (const ev of ['playing', 'pause', 'volumechange']) v.removeEventListener(ev, onAudio)
      document.removeEventListener('visibilitychange', run)
    }
  }, [])

  const toggleSound = () => {
    const v = ref.current
    if (!v) return
    pressed.current = true
    // Pressed while muted (asked-for sound not heard yet, or turned off): turn it on.
    const on = !audible
    wantSound.current = on
    v.muted = !on
    if (on) {
      if (v.preload !== 'auto') {
        v.preload = 'auto'
        v.load()
      }
      v.play().catch(() => {})
    }
    sync.current()
  }

  return (
    <article className={cn('relative isolate overflow-hidden rounded-2xl', className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent),linear-gradient(to_bottom,transparent,black_12%,black_84%,transparent)]"
      >
        {/* Poster underneath, so the clip fades in over the same frame instead of from black. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/videos/nevchun-clip.webp" alt="" className="absolute inset-0 size-full object-cover" />
        <video
          ref={ref}
          muted
          loop
          playsInline
          preload="none"
          disablePictureInPicture
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none',
            shown ? 'opacity-100' : 'opacity-0',
          )}
        >
          <source src="/videos/nevchun-clip.mp4" type="video/mp4" />
        </video>
      </div>

      <div className="flex aspect-[4/3] flex-col justify-between p-4 sm:aspect-video sm:p-6">
        <span className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground/70">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/70" />
            <span className="relative size-1.5 rounded-full bg-primary" />
          </span>
          {lab.title.toLowerCase()} / signal
        </span>

        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-display text-xl font-bold leading-none tracking-[0.04em] sm:text-2xl">Through her eyes</p>
            <p className="mt-2 text-sm text-muted-foreground">How {lab.title} sees the room.</p>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={audible}
            aria-label={audible ? 'Mute NEVCHUN clip' : 'Play NEVCHUN clip with sound'}
            title={audible ? 'Mute' : 'Sound'}
            className="group/snd grid size-9 shrink-0 place-items-center rounded-full bg-black/25 text-foreground/80 ring-1 ring-white/15 backdrop-blur-md transition-[transform,background-color,color] duration-200 hover:bg-black/40 hover:text-foreground active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {audible ? (
              // Three bars that move with the sound; they rest flat under reduced motion.
              <span aria-hidden="true" className="flex h-3.5 items-end gap-[3px]">
                {[0, 0.18, 0.36].map((d) => (
                  <span
                    key={d}
                    className="w-[2.5px] origin-bottom rounded-full bg-primary motion-safe:animate-[snd-bar_0.9s_ease-in-out_infinite]"
                    style={{ height: '100%', animationDelay: `${-d}s` }}
                  />
                ))}
              </span>
            ) : (
              <VolumeX aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      </div>
    </article>
  )
}
