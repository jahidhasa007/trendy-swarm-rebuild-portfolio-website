'use client'

import { Check } from 'lucide-react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AIState } from '@/components/smoothui/ai-core'
import { AIOrbFace } from '@/components/smoothui/ai-orb-face'
import { THEME_KEY, THEMES, type ThemeId } from '@/lib/themes'
import { cn } from '@/lib/utils'

/**
 * Theme picker in the nav, fronted by the AI orb face. The orb watches the pointer, perks up
 * when hovered and listens while the palette list is open.
 *
 * Choosing a new palette plays a short scene: the orb leaves its spot in the nav, flies to the
 * middle of the screen, grows, winks, the colours change while it is up front, it smiles, then
 * it flies back home. The flying orb is a separate copy in a portal (the nav's glass blur makes
 * `position: fixed` relative to the nav), rendered at full size and scaled down at the ends so it
 * stays crisp. Transform and opacity only. With reduced motion the theme simply changes.
 */
const FLY = 168
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/* An animation's promise can stay pending if it gets interrupted, so never wait past its length. */
const settle = (a: { then: (done: () => void) => unknown }, ms: number) =>
  Promise.race([new Promise<void>((r) => void a.then(() => r())), wait(ms + 80)])
const WAVE = 1.1
const WAVE_EASE = [0.22, 1, 0.36, 1] as [number, number, number, number]
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

type Flight = { state: AIState; wink: boolean }

const MOOD: Record<string, string> = {
  lime: 'sharp, electric',
  lavender: 'soft, dreamy',
  cherry: 'bold, warm',
  cyan: 'cool, techy',
}
export function ThemeOrb() {
  const [theme, setTheme] = useState<ThemeId>(THEMES[0].id)
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const [mood, setMood] = useState<AIState | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const flyRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const sparksRef = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const current = document.documentElement.dataset.theme as ThemeId | undefined
    if (current) setTheme(current)
    return () => timers.current.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        rootRef.current?.querySelector<HTMLButtonElement>('[data-orb-trigger]')?.focus()
      }
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    // Focus the current swatch so arrow keys / tab start from it.
    rootRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const apply = (id: ThemeId) => {
    setTheme(id)
    document.documentElement.dataset.theme = id
    try {
      localStorage.setItem(THEME_KEY, id)
    } catch {}
    window.dispatchEvent(new Event('portfolio:theme'))
  }

  /*
   * Switch palettes in one clean step. Without this every part of the page changed at its own pace:
   * some colours snapped, the page background faded over half a second, gradients jumped, and the
   * canvases repainted a frame later, so the change sometimes looked like a hard cut.
   *
   * Now the old page is frozen as a picture (a view transition), the new palette is applied all at
   * once underneath with CSS transitions off, and the new page is uncovered by a circle that grows
   * from the orb in step with the wave's bright edge. The flying orb and wave sit in their own
   * layer above both, so they keep moving. Browsers without view transitions get the instant
   * switch under the wave, as before.
   */
  const swap = (id: ThemeId, reach: number, wave: () => void) => {
    const root = document.documentElement
    const instant = () => {
      root.classList.add('theme-swapping')
      apply(id)
      void root.offsetWidth
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-swapping')))
    }
    if (typeof document.startViewTransition !== 'function') {
      instant()
      wave()
      return
    }
    root.dataset.themeWave = ''
    const vt = document.startViewTransition(instant)
    const cx = innerWidth / 2
    const cy = innerHeight / 2
    vt.ready
      .then(() => {
        wave()
        root.animate(
          { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${reach}px at ${cx}px ${cy}px)`] },
          { duration: WAVE * 1000, easing: `cubic-bezier(${WAVE_EASE.join(',')})`, pseudoElement: '::view-transition-new(root)' },
        )
      })
      .catch(wave)
    vt.finished.finally(() => delete root.dataset.themeWave)
  }

  /* `force` plays the scene even when the palette is already on (the tour's finale). */
  const choose = async (id: ThemeId, force = false) => {
    setOpen(false)
    if ((id === theme && !force) || busy.current) return
    timers.current.forEach(clearTimeout)
    const home = rootRef.current?.querySelector('.ai-orb')?.getBoundingClientRect()
    if (!home || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply(id)
      setMood('done')
      timers.current = [window.setTimeout(() => setMood(null), 1400)]
      return
    }

    busy.current = true
    // Safety net: whatever happens, the scene ends and the nav orb comes back.
    timers.current.push(window.setTimeout(() => {
      if (!busy.current) return
      setFlight(null)
      busy.current = false
    }, 6000))
    setFlight({ state: 'listening', wink: false })
    await frame()
    const el = flyRef.current
    const body = bodyRef.current
    const glow = glowRef.current
    const ring = ringRef.current
    if (!el || !body || !glow || !ring) {
      apply(id)
      setFlight(null)
      busy.current = false
      return
    }
    const homeOrb = () => rootRef.current?.querySelector<HTMLElement>('.ai-orb') ?? null
    const away = () => {
      const r = homeOrb()?.getBoundingClientRect() ?? home
      return { x: r.left + r.width / 2 - FLY / 2, y: r.top + r.height / 2 - FLY / 2, scale: r.width / FLY }
    }
    const start = away()
    const centre = { x: innerWidth / 2 - FLY / 2, y: innerHeight / 2 - FLY / 2 }
    // The wave's bright edge sits at 67% of its radius; size it so that edge ends past the far corners.
    const reach = Math.hypot(innerWidth, innerHeight) / 2 + 24
    const R = (reach * 2) / 0.67
    animate(el, { ...start, opacity: 1 }, { duration: 0 })
    animate(ring, { x: innerWidth / 2 - R / 2, y: innerHeight / 2 - R / 2, width: R, height: R, scale: 0.04, opacity: 0 }, { duration: 0 })

    // 1. Crouch before take-off.
    await settle(animate(body, { scaleX: 1.18, scaleY: 0.78 }, { duration: 0.16, ease: [0.4, 0, 0.6, 1] }), 160)

    // 2. Arc out to the front: x leads, y follows, so the path curves. Stretch along the way.
    animate(glow, { opacity: 1 }, { duration: 0.55 })
    const out = animate(
      el,
      { x: centre.x, y: centre.y, scale: 1 },
      {
        x: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
        y: { duration: 0.7, ease: [0.55, 0, 0.45, 1] },
        scale: { type: 'spring', stiffness: 120, damping: 15 },
      },
    )
    animate(
      body,
      { scaleX: [1.18, 0.86, 1.06, 1], scaleY: [0.78, 1.16, 0.96, 1], rotate: [0, 16, -5, 0] },
      { duration: 0.7, ease: 'easeOut', times: [0, 0.3, 0.7, 1] },
    )
    await settle(out, 900)

    // 3. Soft landing squash, then the wink with a spark burst.
    animate(body, { scaleX: [1, 1.1, 0.97, 1], scaleY: [1, 0.9, 1.03, 1] }, { duration: 0.45, ease: 'easeOut' })
    setFlight({ state: 'idle', wink: true })
    sparksRef.current?.querySelectorAll<HTMLElement>('[data-spark]').forEach((sp, i, all) => {
      const a = (i / all.length) * Math.PI * 2 + 0.3
      const d = FLY * (0.62 + (i % 2) * 0.18)
      animate(
        sp,
        { x: [0, Math.cos(a) * d], y: [0, Math.sin(a) * d], scale: [0.3, 1, 0], opacity: [0, 1, 0] },
        { duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.05 + (i % 3) * 0.03 },
      )
    })
    await wait(420)

    // 4. The colours change, carried across the screen by a ring wave from the orb.
    swap(id, reach, () =>
      animate(ring, { scale: [0.04, 1], opacity: [1, 1, 0] }, { duration: WAVE, ease: WAVE_EASE, times: [0, 0.7, 1] }),
    )
    animate(body, { scale: [1, 1.1, 1] }, { duration: 0.5, ease: 'easeOut' })
    await wait(520)
    setFlight({ state: 'done', wink: false })
    await wait(560)

    // 5. Back home along the mirrored arc.
    animate(glow, { opacity: 0 }, { duration: 0.55 })
    await settle(animate(body, { scale: 1.06 }, { duration: 0.14, ease: 'easeOut' }), 140)
    const to = away()
    const back = animate(
      el,
      to,
      {
        x: { duration: 0.6, ease: [0.55, 0, 0.45, 1] },
        y: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
        scale: { duration: 0.6, ease: [0.65, 0, 0.35, 1] },
      },
    )
    animate(body, { scale: 1, rotate: [0, -12, 0] }, { duration: 0.6, ease: 'easeInOut' })
    await settle(back, 600)
    setFlight(null)
    busy.current = false

    // 6. A little pop as it settles back into the nav.
    const h = homeOrb()
    if (h) animate(h, { scale: [1.32, 0.9, 1.06, 1] }, { duration: 0.55, ease: 'easeOut' })
    setMood('done')
    timers.current = [window.setTimeout(() => setMood(null), 900)]
  }

  // Other parts of the page can ask for a palette change with the full scene (the page tour's end).
  const chooseRef = useRef(choose)
  chooseRef.current = choose
  useEffect(() => {
    const onRequest = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id
      const known = THEMES.find((t) => t.id === id)
      if (known) void chooseRef.current(known.id, true)
    }
    window.addEventListener('portfolio:theme-request', onRequest)
    return () => window.removeEventListener('portfolio:theme-request', onRequest)
  }, [])

  const onArrow = (e: React.KeyboardEvent, i: number) => {
    // Two-column grid: left/right step one tile, up/down step a row.
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key] ?? 0
    if (!step) return
    e.preventDefault()
    const btns = rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    btns?.[(i + step + THEMES.length) % THEMES.length]?.focus()
  }

  const state: AIState = mood ?? (open ? 'listening' : hover ? 'listening' : 'idle')
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0]

  return (
    <div ref={rootRef} className="sm:relative" data-swarm-ignore>
      <button
        type="button"
        data-orb-trigger
        onClick={() => setOpen((o) => !o)}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        aria-expanded={open}
        aria-controls="theme-orb-panel"
        aria-label={`Color theme: ${current.label}. Change theme`}
        className="grid size-10 place-items-center rounded-full outline-none transition-transform duration-300 hover:scale-[1.06] active:scale-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <AIOrbFace size={38} state={state} className={cn(flight && 'opacity-0')} />
      </button>

      {flight &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[95] overflow-hidden"
            style={{ viewTransitionName: 'theme-scene' }}
          >
            <div
              ref={glowRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_40%_at_50%_50%,color-mix(in_oklch,var(--primary)_22%,transparent),rgb(0_0_0/0.35)_70%)] opacity-0"
            />
            {/* Colour wave: a soft wash with a bright edge, scaled out from the orb. */}
            <div
              ref={ringRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 rounded-full opacity-0 will-change-transform bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_16%,transparent)_0_50%,color-mix(in_oklch,var(--primary)_55%,transparent)_64%,color-mix(in_oklch,white_40%,var(--primary))_67%,transparent_70.5%)]"
            />
            <div
              ref={flyRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 origin-center opacity-0 will-change-transform"
              style={{ width: FLY, height: FLY }}
            >
              <div ref={sparksRef} className="absolute inset-0">
                {Array.from({ length: 10 }, (_, i) => (
                  <span
                    key={i}
                    data-spark
                    className={cn(
                      'absolute left-1/2 top-1/2 -ml-1 -mt-1 size-2 rounded-full opacity-0',
                      i % 2 ? 'bg-white shadow-[0_0_10px_white]' : 'bg-primary shadow-[0_0_12px_var(--primary)]',
                    )}
                  />
                ))}
              </div>
              <div ref={bodyRef} className="relative size-full will-change-transform">
                <AIOrbFace size={FLY} state={flight.state} wink={flight.wink} gaze={false} />
              </div>
            </div>
          </div>,
          document.body,
        )}

      <AnimatePresence>
        {open && (
          <motion.div
            id="theme-orb-panel"
            role="radiogroup"
            aria-label="Color theme"
            initial={{ opacity: 0, y: -8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-[calc(100%+0.5rem)] w-[19rem] origin-top-left max-sm:right-0 max-sm:w-auto max-sm:origin-top sm:top-[calc(100%+0.85rem)] rounded-2xl border border-white/10 bg-[linear-gradient(170deg,color-mix(in_oklch,var(--surface)_92%,white_4%),var(--background))] p-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_30px_60px_-20px_rgb(0_0_0/0.85)]"
          >
            <div className="flex items-baseline justify-between px-1.5 pb-2.5 pt-1">
              <p className="font-display text-[15px] font-semibold tracking-[-0.01em]">Pick a vibe</p>
              <p className="font-mono text-[10.5px] text-muted-foreground">{THEMES.length} palettes</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t, i) => {
                const on = theme === t.id
                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => choose(t.id)}
                    onKeyDown={(e) => onArrow(e, i)}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 + i * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    style={{ ['--sw' as string]: t.swatch[3] }}
                    className={cn(
                      'group/tile relative rounded-xl border p-1.5 text-left outline-none transition-[border-color,background-color,box-shadow] duration-300 active:scale-[0.98]',
                      'focus-visible:border-[var(--sw)]',
                      on
                        ? 'border-[color-mix(in_oklch,var(--sw)_55%,transparent)] bg-white/[0.05] shadow-[0_10px_30px_-14px_var(--sw)]'
                        : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]',
                    )}
                  >
                    {/* Mini preview of the palette: its glow over the site's dark base. */}
                    <span
                      aria-hidden="true"
                      className="relative block h-16 overflow-hidden rounded-lg"
                      style={{
                        background: `radial-gradient(90% 120% at 100% 0%, ${t.swatch[3]}, transparent 60%), radial-gradient(80% 100% at 0% 100%, ${t.swatch[1]}, transparent 70%), #0b0b11`,
                      }}
                    >
                      <span className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover/tile:scale-110"
                        style={{ background: `radial-gradient(40% 50% at 70% 30%, ${t.swatch[4]}55, transparent 70%)` }}
                      />
                      {/* Fake page: a heading line and a button in the palette's accent. */}
                      <span className="absolute left-2 top-2.5 h-1 w-8 rounded-full bg-white/70" />
                      <span className="absolute left-2 top-[18px] h-1 w-5 rounded-full" style={{ background: t.swatch[3] }} />
                      <span className="absolute bottom-2 left-2 h-2.5 w-7 rounded-full" style={{ background: t.swatch[3], boxShadow: `0 0 10px -1px ${t.swatch[3]}` }} />
                      <span className="absolute bottom-2 right-2 flex gap-0.5">
                        {t.swatch.map((c) => (
                          <span key={c} className="size-1.5 rounded-full ring-1 ring-black/30" style={{ background: c }} />
                        ))}
                      </span>
                      {on && (
                        <motion.span
                          layoutId="theme-tile-check"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-white text-black shadow-[0_2px_8px_rgb(0_0_0/0.4)]"
                        >
                          <Check className="size-3" strokeWidth={3} />
                        </motion.span>
                      )}
                    </span>
                    <span className="mt-2 block px-1 text-[13px] font-medium leading-tight">{t.label}</span>
                    <span className="block px-1 pb-0.5 font-mono text-[10px] text-muted-foreground">{MOOD[t.id]}</span>
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
