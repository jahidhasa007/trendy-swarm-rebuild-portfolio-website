'use client'

import { CloudRain, Gamepad2, House, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/*
 * Look-and-feel preview for the game in development: getting home safe through a city at night,
 * past muggers and snatchers. The portrait clip plays small, beside the copy, so it is never
 * stretched past its own resolution. It fades in once it can play.
 *
 * The file only loads when the block comes near the viewport and only plays while on screen.
 * With reduced motion it stays on the still poster.
 *
 * On phones the clip leads: it fills the card's width in a shorter 4:5 crop, with a game-style HUD
 * laid over it, and the copy follows. From md up it is the copy beside a phone-shaped frame.
 */
export function GameLookPreview({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let near = false
    let onScreen = false

    const sync = () => {
      if (reduce || !near) return
      if (onScreen && !document.hidden) v.play().catch(() => {})
      else v.pause()
    }

    // Load when within a screen of the viewport.
    const loader = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || near) return
        near = true
        loader.disconnect()
        if (reduce) return
        v.preload = 'auto'
        v.load()
        sync()
      },
      { rootMargin: '800px 0px' },
    )
    const viewer = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
      sync()
    })
    const onPlaying = () => setShown(true)

    loader.observe(v)
    viewer.observe(v)
    v.addEventListener('playing', onPlaying)
    document.addEventListener('visibilitychange', sync)
    if (reduce) setShown(true)
    return () => {
      loader.disconnect()
      viewer.disconnect()
      v.removeEventListener('playing', onPlaying)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return (
    <article
      className={cn(
        'glass grid items-center gap-5 rounded-2xl p-3 sm:p-4 md:grid-cols-[1fr_auto] md:gap-10 md:p-8 lg:p-10',
        className,
      )}
    >
      <div className="px-2 pb-3 sm:px-3 md:p-0">
        {/* On phones the HUD over the clip carries these labels. */}
        <div className="hidden flex-wrap items-center gap-3 md:flex">
          <p className="flex items-center gap-2 font-mono text-xs text-primary">
            <Gamepad2 className="size-4" aria-hidden="true" />
            game.dev / in development
          </p>
          <p className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[10px] text-foreground/75">
            <span className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" aria-hidden="true" />
            look &amp; feel preview
          </p>
        </div>

        <h3 className="font-display text-[2rem] font-bold leading-[1.02] tracking-[-0.015em] text-balance sm:text-4xl md:mt-6">Make it home through the city</h3>
        <p className="mt-3 max-w-[46ch] leading-relaxed text-muted-foreground">
          A survival game set in the back streets of a big city. It is late, it is raining, and
          muggers and snatchers are out in every lane. Dodge them and get home safe.
        </p>
        {/* Phones: the HUD over the clip already shows status, goal and setting. */}
        <dl className="mt-6 hidden flex-wrap gap-2 font-mono md:flex">
          {[
            ['status', 'in development'],
            ['goal', 'get home safe'],
            ['setting', 'Your city'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-white/10 bg-black/35 px-3 py-2">
              <dt className="text-[10px] text-foreground/50">{k}</dt>
              <dd className="mt-0.5 whitespace-nowrap text-xs text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* The clip is portrait (720 x 1280). On phones it is cropped to 4:5 across the card; from md up it
          plays whole in a phone-shaped frame. Either way it is shown at or below its own size. */}
      <div
        aria-hidden="true"
        className="relative order-first aspect-[4/5] w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-[0_30px_60px_-30px_black] md:order-none md:mx-auto md:aspect-[9/16] md:w-[15rem] md:rounded-2xl lg:w-[16rem]"
      >
        {/* Poster sits underneath, so the clip fades in over the same frame instead of from black. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/videos/game-idea.webp" alt="" className="absolute inset-0 size-full object-cover brightness-[1.2]" />
        <video
          ref={ref}
          muted
          loop
          playsInline
          preload="none"
          disablePictureInPicture
          className={cn(
            'absolute inset-0 size-full object-cover brightness-[1.2] contrast-[1.05] transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none',
            shown ? 'opacity-100' : 'opacity-0',
          )}
        >
          <source src="/videos/game-idea.mp4" type="video/mp4" />
        </video>

        {/* Phone HUD: the clip reads as a game screen, not a video box. */}
        <div className="pointer-events-none absolute inset-0 md:hidden">
          <div className="absolute inset-0 shadow-[inset_0_0_80px_rgb(0_0_0/0.65)]" />
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />

          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-foreground/85 backdrop-blur-md">
              <Gamepad2 className="size-3.5 text-primary" />
              in development
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-foreground/85 backdrop-blur-md">
              <CloudRain className="size-3.5 text-primary" />
              11:47 pm
            </span>
          </div>

          <div className="absolute inset-x-3 bottom-3">
            <p className="flex items-center gap-1.5 font-mono text-[10px] text-foreground/70">
              <MapPin className="size-3.5 text-primary" />
              Your city
            </p>
            <div className="mt-2 rounded-lg border border-white/10 bg-black/45 px-3 py-2.5 backdrop-blur-md">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="flex items-center gap-1.5 text-foreground">
                  <House className="size-3.5 text-primary" />
                  get home safe
                </span>
                <span className="tabular-nums text-foreground/60">1.2 km</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[38%] rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
