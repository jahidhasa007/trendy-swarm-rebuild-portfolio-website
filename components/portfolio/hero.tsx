'use client'

import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { ShineButton } from '@/components/ui/shine-button'
import { VenomButton } from '@/components/ui/venom-button'
import { ImageSlot } from '@/components/fx/image-slot'
import { Counter, Magnetic, Tilt } from '@/components/fx/motion-fx'
import { GlassPortrait } from '@/components/fx/glass-portrait'
import { NeuralField } from '@/components/fx/neural-field'
import { SparklesCore } from '@/components/ui/sparkles'
import { HoloIdentity } from '@/components/visuals/identity-visuals'
import { site } from '@/lib/site'
import { SKILLS_REPO } from '@/lib/skills-repo'

function RoleCycle() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % site.roles.length), 2600)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="font-mono text-[13px] text-primary">
      <span className="text-muted-foreground">&gt; </span>
      {site.roles[i]}
      <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-caret bg-primary" />
    </span>
  )
}

/*
 * Ambient light behind the headline. Three soft theme-coloured pools drift slowly. They are plain
 * radial gradients moved with transforms, so the browser paints them once and only composites
 * after that. (The earlier gradient animation ran an SVG goo filter plus a 40px blur over the
 * whole hero, re-painted every frame: the main cause of the hero feeling heavy and flickering.)
 */
function HeroAura() {
  return (
    <div
      aria-hidden="true"
      data-swarm-ignore
      className="pointer-events-none absolute inset-0 -z-20 overflow-hidden opacity-70 [mask-image:radial-gradient(ellipse_70%_60%_at_35%_55%,black_30%,transparent_100%)]"
    >
      <span className="hero-pool absolute left-[2%] top-[22%] size-[46rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_26%,transparent),transparent)] [animation-duration:26s]" />
      <span className="hero-pool absolute left-[28%] top-[40%] size-[38rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--glow)_22%,transparent),transparent)] [animation-delay:-9s] [animation-duration:32s]" />
      <span className="hero-pool absolute left-[-8%] top-[55%] size-[34rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--deep)_40%,transparent),transparent)] [animation-delay:-17s] [animation-duration:38s]" />
    </div>
  )
}

/* Aceternity "Sparkles": a light beam with drifting particles directly under the headline. */
function HeadlineSparkles() {
  return (
    <div
      aria-hidden="true"
      data-swarm-ignore
      className="pointer-events-none absolute left-0 top-full -z-10 mt-1 h-40 w-full max-w-[40rem] [mask-image:radial-gradient(350px_200px_at_top,black_20%,transparent)]"
    >
      <div className="absolute inset-x-20 top-0 bg-gradient-to-r from-transparent via-primary to-transparent h-[2px] w-3/4 blur-sm" />
      <div className="absolute inset-x-20 top-0 bg-gradient-to-r from-transparent via-primary to-transparent h-px w-3/4" />
      <div className="absolute inset-x-60 top-0 bg-gradient-to-r from-transparent via-[var(--glow)] to-transparent h-[5px] w-1/4 blur-sm" />
      <div className="absolute inset-x-60 top-0 bg-gradient-to-r from-transparent via-[var(--glow)] to-transparent h-px w-1/4" />
      <SparklesCore
        background="transparent"
        minSize={0.4}
        maxSize={1}
        particleDensity={520}
        className="w-full h-full"
        particleColor="#FFFFFF"
      />
    </div>
  )
}

/*
 * "Start a project": on desktop the live slime button (tendrils hunt and grab the cursor, a click
 * ripples and jumps to #contact). It runs in local mode, so its canvas scrolls with the button and
 * never trails it, and there is no flood. Touch screens and reduced motion get the nav's
 * orbiting-light pill.
 *
 * Until the page knows which one to show (server render, before hydration), CSS picks: desktop gets
 * a still copy of the slime button (.venom-shell), so a reload never flashes the pill first. The
 * same still look stays under the live button until its canvas starts, then fades out.
 */
const DESKTOP_CTA = '(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function StartProject() {
  const [desktop, setDesktop] = useState<boolean | null>(null)
  useEffect(() => {
    const mq = matchMedia(DESKTOP_CTA)
    const set = () => setDesktop(mq.matches)
    set()
    mq.addEventListener('change', set)
    return () => mq.removeEventListener('change', set)
  }, [])
  const label = (
    <>
      Start a project
      <ArrowUpRight className="size-4 text-primary" aria-hidden="true" />
    </>
  )
  let button
  if (desktop === null)
    button = (
      <>
        <span className="cta-touch">
          <ShineButton href="#contact">{label}</ShineButton>
        </span>
        <a href="#contact" className="cta-desk venom-shell h-12 w-[13.5rem] text-base">
          <span className="venom-label">{label}</span>
        </a>
      </>
    )
  else if (!desktop) button = <ShineButton href="#contact">{label}</ShineButton>
  else
    button = (
      <VenomButton
        local={250}
        flood={false}
        captureRadius={44}
        senseRadius={220}
        holdRadius={190}
        maxTendrils={6}
        radius={14}
        className="venom-shell h-12 w-[13.5rem] text-base"
        onClick={() => {
          const el = document.getElementById('contact')
          if (el) el.scrollIntoView({ behavior: 'smooth' })
          history.replaceState(null, '', '#contact')
        }}
      >
        {label}
      </VenomButton>
    )
  // One wrapper that stays the same element whichever button is inside. The swarm may pick its pieces
  // before the page knows which button to show; a button swapped in later would skip the build, and
  // the slime's canvas opts out of the swarm (data-swarm-ignore). As one block, the swarm keeps the
  // whole thing hidden, slime included, until an agent builds it.
  return (
    <span data-swarm-block className="inline-flex">
      {button}
    </span>
  )
}

export function Hero() {
  const reduce = useReducedMotion()

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <HeroAura />
      <NeuralField className="absolute inset-0 -z-10 size-full [mask-image:radial-gradient(ellipse_80%_70%_at_60%_40%,black,transparent)]" />

      <div className="mx-auto grid min-h-[100dvh] max-w-7xl items-center gap-14 px-5 pb-16 pt-28 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10 lg:px-10">
        <div className="flex flex-col gap-8">
          <RoleCycle />

          <div className="relative">
            <h1 className="relative font-display text-[clamp(2.8rem,7.2vw,6.2rem)] font-bold leading-[0.95] tracking-[-0.02em]">
              <span className="block">{site.headline[0]}</span>
              <span className="block text-primary text-glow">{site.headline[1]}</span>
            </h1>
            <HeadlineSparkles />
          </div>

          <p className="max-w-[46ch] text-lg leading-relaxed text-muted-foreground">
            {site.intro}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {/* Phones: About first in purple, then Skills as the dark button ("Start a project" is in the nav). */}
            {/* A pill like its neighbour, lit from above, with the arrow in its own chip to echo "400+". */}
            <a
              href="#about"
              className="group inline-flex h-12 items-center gap-3 rounded-full bg-[linear-gradient(180deg,color-mix(in_oklch,var(--primary)_88%,white),var(--primary)_55%,color-mix(in_oklch,var(--primary)_88%,black))] pl-5 pr-1.5 font-semibold tracking-[-0.01em] text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.4),inset_0_-1px_0_rgb(0_0_0/0.12),0_10px_30px_-12px_var(--primary)] transition-[filter,scale,box-shadow] duration-300 hover:brightness-105 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.4),inset_0_-1px_0_rgb(0_0_0/0.12),0_12px_36px_-10px_var(--primary)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:hidden"
            >
              About
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-full bg-primary-foreground/[0.1] shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--primary-foreground)_14%,transparent)]"
              >
                <ArrowDownRight className="size-4 transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              </span>
            </a>
            <span className="md:hidden">
              <ShineButton href="/skills" aria-label={`Skills, ${SKILLS_REPO.glance[0].value} in the library`} className="[&>span:last-child]:pr-1.5">
                Skills
                {/* An inset chip with the library's size: says what is behind the button instead of decorating it. */}
                <span
                  aria-hidden="true"
                  className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.07] pl-2.5 pr-2 font-mono text-[11.5px] font-medium tabular-nums text-foreground/85 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]"
                >
                  {SKILLS_REPO.glance[0].value}
                  <ArrowRight className="size-3.5 text-primary" />
                </span>
              </ShineButton>
            </span>

            <span className="hidden md:inline-flex">
              <Magnetic>
                <a
                  href="/skills"
                  aria-label={`Explore skills, ${SKILLS_REPO.glance[0].value} in the library`}
                  className="group inline-flex h-12 items-center gap-3 rounded-lg bg-primary pl-5 pr-1.5 font-semibold text-primary-foreground shadow-[0_0_40px_-10px_var(--primary)] transition-[filter,scale] duration-300 hover:brightness-105 active:scale-[0.97]"
                >
                  Explore skills
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary-foreground/[0.09] pl-2.5 pr-2 font-mono text-[11.5px] font-medium tabular-nums shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--primary-foreground)_12%,transparent)] transition-colors duration-300 group-hover:bg-primary-foreground/[0.14]"
                  >
                    {SKILLS_REPO.glance[0].value}
                    <ArrowRight className="size-3.5 transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] group-hover:translate-x-0.5" />
                  </span>
                </a>
              </Magnetic>
            </span>
            <span className="hidden md:inline-flex">
              <StartProject />
            </span>
          </div>
        </div>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          className="relative mx-auto w-full max-w-md lg:max-w-[25rem]"
        >
          <div data-swarm-block className="relative">
            <span
              aria-hidden="true"
              data-swarm-ignore
              className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[125%] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-dashed border-primary/20"
            />
            <span
              aria-hidden="true"
              data-swarm-ignore
              className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/5"
            />

            <GlassPortrait>
              <Tilt max={7}>
                <div className="glass hud rounded-2xl p-2.5">
                  <div className="flex items-center justify-between px-2 pb-3 pt-1 font-mono text-xs">
                    <span>{site.fullName}</span>
                    <span className="text-muted-foreground">aka {site.alias}</span>
                  </div>
                  <div className="relative overflow-hidden rounded-xl">
                    <ImageSlot image={site.portrait} fallback={<HoloIdentity />} priority sizes="(min-width: 1024px) 28rem, 90vw" className="aspect-[4/5]" />
                    {site.portrait.src && (
                      <div aria-hidden="true" data-swarm-ignore className="pointer-events-none absolute inset-0">
                        <span className="absolute inset-0 bg-[linear-gradient(to_top,color-mix(in_oklch,var(--deep)_55%,black)_0%,transparent_38%),radial-gradient(70%_50%_at_80%_0%,color-mix(in_oklch,var(--glow)_14%,transparent),transparent_70%)]" />
                        <span className="absolute left-3 top-3 size-5 border-l border-t border-primary/70" />
                        <span className="absolute right-3 top-3 size-5 border-r border-t border-primary/70" />
                        <span className="absolute bottom-3 left-3 size-5 border-b border-l border-primary/70" />
                        <span className="absolute bottom-3 right-3 size-5 border-b border-r border-primary/70" />
                        <span className="absolute left-5 top-5 flex items-center gap-2 rounded-md border border-white/10 bg-black/45 px-2 py-1 font-mono text-[10px] text-white/80 backdrop-blur-sm">
                          <span className="size-1.5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" />
                          {site.handle}-01
                        </span>
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      data-swarm-ignore
                      className="pointer-events-none absolute inset-x-0 top-0 h-full animate-scan bg-[linear-gradient(to_bottom,transparent_0%,color-mix(in_oklch,var(--primary)_12%,transparent)_48%,color-mix(in_oklch,var(--primary)_50%,transparent)_50%,transparent_52%)]"
                    />
                  </div>
                </div>
              </Tilt>
            </GlassPortrait>
          </div>
          <div className="mt-7 border-t border-border pt-5">
            <div className="flex items-center justify-between gap-4 text-sm">
              <p className="flex items-center gap-2 whitespace-nowrap font-medium">
                <span className="size-2 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" aria-hidden="true" />
                {site.available ? 'Available for new projects' : 'Currently booked'}
              </p>
            </div>
            <dl className="mt-4 grid grid-cols-3 divide-x divide-border">
              {site.stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-1.5 px-4 first:pl-0 last:pr-0">
                  <dt className="order-2 text-xs leading-snug text-muted-foreground">{s.label}</dt>
                  <dd className="font-display text-3xl font-bold leading-none tabular-nums text-foreground">
                    <Counter value={s.value} suffix={s.suffix} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
