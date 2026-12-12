'use client'

import {
  Bot,
  CodeXml,
  Cpu,
  FlaskConical,
  Globe,
  type LucideIcon,
  MessagesSquare,
  PenTool,
  ScanEye,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
} from 'lucide-react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { spotlightMove } from '@/components/fx/motion-fx'
import { Card } from '@/components/ui/card'
import { CircularSplitRoll, type RollItem } from '@/components/ui/circular-split-roll'
import { type SceneMode, SplineScene } from '@/components/ui/splite'
import { Spotlight } from '@/components/ui/spotlight'
import { SERVICE_VISUALS } from '@/components/visuals/agentic-visuals'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'

const ICONS: Record<string, LucideIcon> = {
  globe: Globe,
  bag: ShoppingBag,
  cpu: Cpu,
  bot: Bot,
  flask: FlaskConical,
}

const FEATURED = 'cpu'

/* One live agentic-AI diagram per service for the desktop roll (no project screenshots). */
const ROLL: RollItem[] = site.services.map((s) => {
  const Visual = SERVICE_VISUALS[s.icon]
  return { id: s.icon, title: s.title, body: s.body, alt: s.title, visual: Visual ? <Visual /> : null }
})

const PROCESS: { title: string; body: string; meta: string; icon: LucideIcon; key?: boolean }[] = [
  {
    title: 'Discover',
    body: 'We talk through your business, your customers and what success looks like.',
    meta: 'brief',
    icon: MessagesSquare,
  },
  {
    title: 'Design',
    body: 'Layout, flows and visual direction, shaped around the people who will use it.',
    meta: 'flows + ui',
    icon: PenTool,
  },
  {
    title: 'Build',
    body: 'AI-assisted development in small, reviewable steps you can follow along.',
    meta: 'ai-assisted',
    icon: CodeXml,
  },
  {
    title: 'Agent review',
    body: 'AI agents check every change for bugs, security and quality, then I do a final master review.',
    meta: 'agents > master',
    icon: ScanEye,
    key: true,
  },
  {
    title: 'Real test',
    body: 'Tested on real phones, real counters and slow connections, not just a dev screen.',
    meta: 'real devices',
    icon: Smartphone,
    key: true,
  },
  {
    title: 'Launch',
    body: 'Deploy to production and hand over everything you need to run it.',
    meta: 'ship',
    icon: Globe,
  },
]

/* A real-looking slice of the workflow: a plain-language request, the files the agents touched, and the review gates. */
const DIFF: { op: '+' | '~'; file: string; add: number; del?: number }[] = [
  { op: '+', file: 'app/order/page.tsx', add: 142 },
  { op: '+', file: 'lib/cart.ts', add: 58 },
  { op: '~', file: 'components/menu-card.tsx', add: 12, del: 4 },
]
const GATES = ['types', 'security', 'real device']

function PromptDiff() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.5 })
  const reduce = useReducedMotion()
  const show = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 6 },
          animate: inView ? { opacity: 1, y: 0 } : undefined,
          transition: { duration: 0.45, delay: 0.15 + i * 0.18, ease: [0.16, 1, 0.3, 1] as const },
        }

  return (
    <div ref={ref} className="rounded-xl border border-white/10 bg-background/70 font-mono text-[12px] shadow-[0_20px_50px_-30px_black] backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[10.5px] text-muted-foreground">
        <span>session / restaurant</span>
        <span className="flex items-center gap-1.5 text-primary">
          <span className="size-1.5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" aria-hidden="true" />
          agents: 3
        </span>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <motion.p {...show(0)} className="text-foreground">
          <span className="text-primary">&gt;</span> add online ordering to the menu
        </motion.p>
        <ul className="flex flex-col gap-1.5">
          {DIFF.map((d, i) => (
            <motion.li key={d.file} {...show(i + 1)} className="flex items-center gap-3">
              <span className={d.op === '+' ? 'text-primary' : 'text-muted-foreground'}>{d.op}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{d.file}</span>
              <span className="tabular-nums text-primary">+{d.add}</span>
              {d.del && <span className="tabular-nums text-[#ff7a7a]">-{d.del}</span>}
            </motion.li>
          ))}
        </ul>
        <motion.div {...show(4)} className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
          <span className="mr-1 text-[10.5px] text-muted-foreground">review</span>
          {GATES.map((g) => (
            <span key={g} className="flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10.5px] text-primary">
              <ShieldCheck className="size-3" aria-hidden="true" />
              {g}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

const ROBOT_SCENE = 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode'
/* A rendered frame of the same scene, shown on devices too slow to run it live. */
const ROBOT_STILL = '/images/robot-still.webp'

/** Mounts the Spline robot only once the card is near the viewport, so its runtime never blocks first paint. */
function RobotStage({ active }: { active: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useInView(ref, { once: true, margin: '1200px 0px' })
  const [idle, setIdle] = useState(false)
  const [mode, setMode] = useState<SceneMode | null>(null)
  const step = PROCESS[active]

  // Warm the robot up early: once the page has settled, load the Spline runtime and scene in the
  // background (desktop only), so it is already standing when the visitor scrolls down to it
  // instead of spinning up on arrival.
  useEffect(() => {
    if (!matchMedia('(min-width: 1024px)').matches) return
    let id = 0
    const go = () => {
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1))
      id = ric(() => setIdle(true), { timeout: 4000 }) as number
    }
    const t = window.setTimeout(go, 3500)
    return () => {
      window.clearTimeout(t)
      window.cancelIdleCallback?.(id)
    }
  }, [])

  return (
    // Hidden below lg: on phones the robot cannot be steered and its runtime is the heaviest
    // download on the page. A hidden element never intersects, so Spline is never fetched there.
    <div ref={ref} className="relative hidden lg:block lg:min-h-[38rem]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[55%] size-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--glow)_30%,transparent),transparent_65%)] blur-2xl"
      />
      <div
        data-swarm-block
        className="absolute inset-0 [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,black_68%,transparent),linear-gradient(to_right,transparent,black_22%,black_92%,transparent)] max-lg:pointer-events-none"
      >
        {(near || idle) && (
          <SplineScene scene={ROBOT_SCENE} still={ROBOT_STILL} onModeChange={setMode} className="size-full" />
        )}
      </div>

      <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-md border border-white/10 bg-background/60 px-2.5 py-1.5 font-mono text-[10.5px] backdrop-blur-sm sm:left-6 sm:top-6">
        <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" aria-hidden="true" />
        <span className="text-muted-foreground">now running</span>
        <span className="text-primary">
          {String(active + 1).padStart(2, '0')} {step.title.toLowerCase()}
        </span>
      </div>
      {mode === 'live' && (
        <p className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-mono text-[10.5px] text-muted-foreground lg:block">
          interactive 3D, move your cursor over it
        </p>
      )}
    </div>
  )
}

function Process() {
  const [active, setActive] = useState(3)

  return (
    <Card className="relative mt-14 rounded-2xl border-border bg-[linear-gradient(160deg,color-mix(in_oklch,var(--surface)_85%,white_2%),var(--background)_70%)] shadow-[inset_0_1px_0_oklch(1_0_0/7%)]">
      <Spotlight size={420} className="from-primary/20 via-primary/5 to-transparent" />
      <div className="grid lg:grid-cols-[1.2fr_0.8fr]">
        <div className="relative z-10 p-6 sm:p-10">
          <p className="font-mono text-xs text-primary">process.run</p>
          <h3 className="mt-3 font-display text-3xl font-bold sm:text-4xl">How a project runs</h3>
          <p className="mt-3 max-w-[48ch] text-muted-foreground">
            Six steps, every time. Nothing ships without an <span className="text-foreground">agent review</span> and a{' '}
            <span className="text-foreground">real test</span>.
          </p>

          <ol className="mt-9 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {PROCESS.map((p, i) => {
              const Icon = p.icon
              const on = i === active
              return (
                <li key={p.title}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                    className={cn(
                      'group flex w-full gap-4 rounded-xl border p-3.5 text-left transition-[background-color,border-color] duration-300',
                      on ? 'border-primary/35 bg-primary/[0.07]' : 'border-transparent hover:bg-white/[0.03]',
                    )}
                  >
                    <span
                      className={cn(
                        'relative grid size-11 shrink-0 place-items-center rounded-xl border transition-[border-color,background-color,color,box-shadow,translate] duration-300 group-hover:-translate-y-0.5',
                        on
                          ? 'border-primary/60 bg-[linear-gradient(145deg,color-mix(in_oklch,var(--primary)_32%,transparent),color-mix(in_oklch,var(--primary)_8%,transparent))] text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_4px_color-mix(in_oklch,var(--primary)_10%,transparent),0_8px_24px_-8px_var(--primary)]'
                          : 'border-white/10 bg-[linear-gradient(145deg,rgb(255_255_255/0.07),rgb(255_255_255/0.015))] text-primary/80 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] group-hover:border-primary/35 group-hover:text-primary',
                      )}
                    >
                      <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute -right-0.5 -top-0.5 size-2 rounded-full border-2 border-background bg-primary transition-opacity duration-300',
                          on ? 'opacity-100 shadow-[0_0_8px_var(--primary)]' : 'opacity-0',
                        )}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                        {String(i + 1).padStart(2, '0')} / {p.meta}
                        {p.key && <span className="rounded-sm bg-primary/15 px-1 text-primary">core</span>}
                      </span>
                      <span className="mt-1 block font-semibold">{p.title}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{p.body}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <RobotStage active={active} />
      </div>
    </Card>
  )
}

/* The original card grid: shown on tablets and phones, and with reduced motion. */
function ServiceCards() {
  // The AI service leads; if it was removed in the admin panel, the first service does.
  const featured = site.services.find((s) => s.icon === FEATURED) ?? site.services[0]
  const rest = site.services.filter((s) => s !== featured)

  return (
    <div className="mx-auto max-w-7xl px-5 lg:px-10">
      <div className="grid gap-4 lg:grid-cols-12">
        <article
          onPointerMove={spotlightMove}
          className="spotlight relative flex flex-col lg:min-h-[24rem] justify-between overflow-hidden rounded-2xl border border-primary/30 bg-[radial-gradient(90%_70%_at_0%_100%,color-mix(in_oklch,var(--glow)_32%,transparent),transparent_65%),linear-gradient(160deg,color-mix(in_oklch,var(--deep)_30%,var(--surface)),var(--background))] p-5 sm:p-8 lg:col-span-5"
        >
          <PromptDiff />
          <div className="relative mt-8">
            <h3 className="font-display text-3xl font-bold">{featured.title}</h3>
            <p className="mt-3 max-w-[36ch] text-muted-foreground">{featured.body}</p>
          </div>
        </article>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {rest.map((s, i) => {
            const Icon = ICONS[s.icon]
            return (
              <article
                key={s.title}
                onPointerMove={spotlightMove}
                className="glass spotlight group flex gap-4 rounded-2xl p-5 sm:flex-col sm:gap-6 sm:p-6"
              >
                <span className="flex shrink-0 items-start justify-between sm:w-full">
                  <span className="grid size-11 place-items-center rounded-lg border border-border bg-white/[0.04] text-primary transition-[border-color,background-color] duration-500 group-hover:border-primary/50 group-hover:bg-primary/10">
                    <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="hidden font-mono text-xs text-muted-foreground/60 transition-colors duration-300 group-hover:text-primary sm:inline">
                    {String(i + 2).padStart(2, '0')}
                  </span>
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </article>
            )
          })}
        </div>
      </div>

    </div>
  )
}

export function Services() {
  return (
    <section id="services" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <h2 className="max-w-3xl text-balance font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.015em]">
          What I can build <span className="text-muted-foreground">for you.</span>
        </h2>
      </div>

      <CircularSplitRoll
        items={ROLL}
        label="Services"
        // A shorter beat per service: the roll used to take more than three screens of scrolling.
        beat={0.45}
        className="mt-14"
        fallback={<ServiceCards />}
      />

      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <Process />
      </div>
    </section>
  )
}
