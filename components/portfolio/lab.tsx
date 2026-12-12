'use client'

import { Bot, Check, CornerDownLeft } from 'lucide-react'
import { useInView } from 'motion/react'
import { type FormEvent, memo, useEffect, useRef, useState } from 'react'
import { type FolderSheet, FrostedFolderLookbook } from '@/components/ui/frosted-folder-lookbook'
import { AgentCore, PHASES } from '@/components/visuals/agent-core'
import { DotAgent } from '@/components/visuals/dot-agent/dot-agent'
import { NevchunClip } from '@/components/visuals/nevchun-clip'
import { SparklesCore } from '@/components/ui/sparkles'
import { useTourStop } from '@/components/swarm/tour-stop'
import { lab } from '@/lib/site'
import { cn } from '@/lib/utils'
import { site } from '@/lib/site'

type Line = { kind: 'cmd' | 'out' | 'err'; text: string }

const COMMANDS = Object.keys(lab.commands)
const BOOT: Line[] = [
  { kind: 'out', text: 'agent shell, research build.' },
  { kind: 'out', text: `commands: ${[...COMMANDS, 'clear'].join(', ')}` },
]

function AgentTerminal({ onBusyChange }: { onBusyChange?: (busy: boolean) => void }) {
  const [lines, setLines] = useState<Line[]>(BOOT)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange])

  // Introduce itself the first time it scrolls into view.
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { once: true, amount: 0.6 })
  const greeted = useRef(false)
  useEffect(() => {
    if (!inView || greeted.current) return
    greeted.current = true
    const id = window.setTimeout(() => run('status'), 500)
    timers.current.push(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView])

  const run = (raw: string) => {
    const cmd = raw.trim().toLowerCase()
    if (!cmd || busy) return
    if (cmd === 'clear') {
      setLines([])
      return
    }
    const reply = cmd === 'help' ? [`commands: ${[...COMMANDS, 'clear'].join(', ')}`] : lab.commands[cmd]
    setLines((l) => [...l, { kind: 'cmd', text: cmd }])
    if (!reply) {
      setLines((l) => [...l, { kind: 'err', text: `unknown command "${cmd}". type help.` }])
      return
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setBusy(true)
    reply.forEach((text, i) => {
      const id = window.setTimeout(
        () => {
          setLines((l) => [...l, { kind: 'out', text }])
          if (i === reply.length - 1) setBusy(false)
        },
        reduce ? 0 : 260 + i * 220,
      )
      timers.current.push(id)
    })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(input)
    setInput('')
  }

  return (
    <div ref={rootRef} className="glass-strong hud flex flex-col overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <Bot className="size-4 text-primary" aria-hidden="true" />
          agent@{site.handle.toLowerCase()}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">{busy ? 'thinking' : 'idle'}</span>
      </div>

      <div
        ref={scroller}
        role="log"
        aria-live="polite"
        className="h-64 overflow-y-auto px-4 py-4 font-mono lg:h-0 lg:min-h-64 lg:flex-1 text-[13px] leading-relaxed"
      >
        {lines.map((l, i) => (
          <p
            key={i}
            className={
              l.kind === 'cmd' ? 'mt-2 text-foreground first:mt-0' : l.kind === 'err' ? 'text-red-300' : 'text-muted-foreground'
            }
          >
            {l.kind === 'cmd' && <span className="text-primary">$ </span>}
            {l.text}
          </p>
        ))}
        {busy && <span className="mt-1 inline-block h-4 w-2 animate-caret bg-primary" aria-hidden="true" />}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border px-4 pt-3">
        {COMMANDS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => run(c)}
            disabled={busy}
            className="rounded-md border border-border bg-white/[0.03] px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors duration-200 hover:border-primary/50 hover:text-primary disabled:opacity-50"
          >
            {c}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 px-4 pb-4 pt-3">
        <label htmlFor="nevchun-cmd" className="font-mono text-sm text-primary">
          $
        </label>
        <input
          id="nevchun-cmd"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="type a command, or help"
          className="min-w-0 flex-1 bg-transparent font-mono text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Run command"
          className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground transition-transform active:scale-95"
        >
          <CornerDownLeft className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}

const ROADMAP = lab.commands.roadmap.map((line) => ({ done: line.startsWith('[x]'), label: line.slice(4) }))
const SHIPPED = ROADMAP.filter((r) => r.done).length
const PHASE_NOTES = Object.fromEntries(
  lab.commands.architecture.map((line) => {
    const [k, v] = line.split('->').map((x) => x.trim())
    return [k, v]
  }),
)

const STAGE = ['v0.1', 'v0.2', 'next', 'later']

const PLATES: FolderSheet[] = [
  {
    image: '/images/lab/sketch.webp',
    alt: 'Placeholder: replace with your first sketch',
    code: 'Plate 01',
    title: 'First sketch',
    detail: 'Where the project started, on paper',
    position: '50% 30%',
  },
  {
    image: '/images/lab/workstation.webp',
    alt: 'Placeholder: replace with your workstation',
    code: 'Plate 02',
    title: 'The workstation',
    detail: 'A training run, 78% through',
    position: '55% 60%',
  },
  {
    image: '/images/lab/agent-console.webp',
    alt: 'Placeholder: replace with your agent console',
    code: 'Plate 03',
    title: 'Agent console',
    detail: 'The chat interface, early build',
    position: '52% 45%',
  },
  {
    image: '/images/lab/hologram.webp',
    alt: 'Placeholder: replace with a concept image',
    code: 'Plate 04',
    title: 'In the room',
    detail: 'Concept: an agent with presence',
    position: '40% 40%',
  },
]

function FieldNotes() {
  const fileRef = useRef<HTMLDivElement>(null)
  // The page tour opens the file once, holds it open for a look, then closes it and moves on.
  const [tourOpen, setTourOpen] = useState<boolean>()
  useTourStop(fileRef, (done) => {
    const el = fileRef.current
    if (!el) return done()
    const timers: number[] = []
    const takeOver = () => {
      // The visitor reached for the file: it is theirs now, and the tour ends here.
      timers.forEach(clearTimeout)
      setTourOpen(undefined)
      done(true)
    }
    el.addEventListener('pointerdown', takeOver, { once: true })
    timers.push(window.setTimeout(() => setTourOpen(true), 250))
    timers.push(window.setTimeout(() => setTourOpen(false), 4000))
    timers.push(
      window.setTimeout(() => {
        el.removeEventListener('pointerdown', takeOver)
        done()
      }, 5000),
    )
    return () => {
      timers.forEach(clearTimeout)
      el.removeEventListener('pointerdown', takeOver)
    }
  })

  return (
    <div className="mt-16 grid items-center gap-8 [--ffl-h:31rem] sm:[--ffl-h:clamp(34rem,80svh,44rem)] lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
      <div ref={fileRef} data-swarm-block data-tour-stop className="relative">
        <FrostedFolderLookbook
          requestOpen={tourOpen}
          page
          pageHeader={[`${lab.title} / field notes`, '4 plates · tap to close']}
          title="Field notes"
          subtitle={`${lab.title}, from sketch to agent`}
          line="Lab file · in progress"
          footer={`${site.handle.toLowerCase()} / lab`}
          wordmark={lab.title}
          sheets={PLATES}
          openLabel="Open field notes"
          closeLabel="Close field notes"
          tint="var(--glow)"
          base="color-mix(in oklch, var(--deep) 35%, var(--background))"
          paper="#f1f4f2"
          background="transparent"
          height="var(--ffl-h)"
          className="rounded-3xl"
        />
      </div>

      <DotAgent className="h-[30rem] sm:h-[var(--ffl-h)] lg:order-last" />

      <NevchunClip className="mx-auto w-full max-w-3xl lg:order-last lg:col-span-2" />
    </div>
  )
}

function RoadmapPanel() {
  const pct = Math.round((SHIPPED / ROADMAP.length) * 100)
  return (
    <div className="glass-strong hud flex flex-col overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 font-mono text-xs text-muted-foreground">
        <span>roadmap.sys</span>
        <span className="text-primary">
          {SHIPPED}/{ROADMAP.length} shipped
        </span>
      </div>

      <div className="px-5 pt-5">
        <p className="flex items-baseline justify-between">
          <span className="font-display text-4xl font-bold tabular-nums text-primary">{pct}%</span>
          <span className="font-mono text-[11px] text-muted-foreground">toward autonomous runs</span>
        </p>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {ROADMAP.map((r) => (
            <span
              key={r.label}
              className={cn('h-1.5 rounded-full', r.done ? 'bg-primary shadow-[0_0_10px_var(--primary)]' : 'bg-white/[0.07]')}
            />
          ))}
        </div>
      </div>

      <ol className="relative mt-6 flex flex-col gap-5 px-5 pb-6">
        <span aria-hidden="true" className="absolute bottom-8 left-[29px] top-2 w-px bg-gradient-to-b from-primary/70 via-primary/25 to-white/[0.06]" />
        {ROADMAP.map((r, i) => {
          const current = !r.done && (i === 0 || ROADMAP[i - 1].done)
          return (
            <li key={r.label} className="relative flex items-start gap-4">
              {r.done ? (
                <span className="relative grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
              ) : (
                <span
                  className={cn(
                    'relative grid size-5 shrink-0 place-items-center rounded-full border bg-background',
                    current ? 'border-primary' : 'border-white/15',
                  )}
                >
                  {current && <span className="size-1.5 animate-pulse rounded-full bg-primary" />}
                </span>
              )}
              <span className="min-w-0 flex-1 -translate-y-0.5">
                <span className={cn('block text-sm', r.done || current ? 'text-foreground' : 'text-muted-foreground')}>
                  {r.label}
                </span>
                <span className="mt-0.5 block font-mono text-[10.5px] text-muted-foreground">
                  {STAGE[i] ?? 'later'} / {r.done ? 'shipped' : current ? 'in progress' : 'planned'}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/* Star-field backdrop for the section. Memoised with no props: Lab re-renders on every agent-loop
   tick, and a fresh options object would make tsParticles rebuild the whole field each time. */
const LabSparkles = memo(function LabSparkles() {
  return (
    <div
      aria-hidden="true"
      data-swarm-ignore
      className="pointer-events-none absolute inset-0 -z-10 [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_88%,transparent),radial-gradient(85%_70%_at_55%_40%,black_35%,transparent_100%)]"
    >
      <SparklesCore
        id="lab-sparkles"
        background="transparent"
        minSize={0.4}
        maxSize={1.2}
        speed={2}
        particleDensity={18}
        particleColor="#FFFFFF"
        className="size-full"
      />
    </div>
  )
})

export function Lab() {
  const [tick, setTick] = useState(0)
  const [thinking, setThinking] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)
  const visible = useInView(sectionRef, { amount: 0.1 })

  useEffect(() => {
    if (!visible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setTick((t) => t + 1), thinking ? 700 : 2200)
    return () => clearInterval(id)
  }, [thinking, visible])

  const phase = PHASES[tick % PHASES.length]

  return (
    <section ref={sectionRef} id="lab" className="relative isolate overflow-hidden py-20 sm:py-28">
      <LabSparkles />
      <span
        aria-hidden="true"
        data-swarm-ignore
        className="pointer-events-none absolute right-[5%] top-10 -z-10 size-[40rem] rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--deep)_35%,transparent),transparent_65%)] blur-3xl"
      />

      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="flex items-center gap-2 font-mono text-xs text-primary">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-primary/70" />
                <span className="relative size-2 rounded-full bg-primary" />
              </span>
              {lab.status}
            </p>
            <h2
              data-text={lab.title}
              className="glitch mt-5 font-display text-[clamp(3.4rem,9vw,7.5rem)] font-bold leading-[0.9] tracking-[0.02em] text-glow"
            >
              {lab.title}
            </h2>
            <p className="mt-3 font-mono text-sm text-muted-foreground">{lab.kind}</p>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">{lab.description}</p>

            <div className="mt-8 rounded-xl border border-border bg-white/[0.02] p-4" aria-live="off">
              <p className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                <span>agent loop</span>
                <span className={thinking ? 'text-primary' : undefined}>{thinking ? 'running command' : 'idle cycle'}</span>
              </p>
              <ol className="mt-3 grid grid-cols-4 gap-1.5">
                {PHASES.map((p) => (
                  <li
                    key={p}
                    className={cn(
                      'h-1 rounded-full transition-colors duration-500',
                      p === phase ? 'bg-primary shadow-[0_0_10px_var(--primary)]' : 'bg-white/10',
                    )}
                  />
                ))}
              </ol>
              <p className="mt-3 font-mono text-sm">
                <span className="text-primary">{phase}</span>
                <span className="text-muted-foreground">{`  ${PHASE_NOTES[phase] ?? ''}`}</span>
              </p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[36rem]">
            <AgentCore tick={tick} thinking={thinking} />
          </div>
        </div>

        <FieldNotes />

        <div className="mt-16 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <AgentTerminal onBusyChange={setThinking} />
          <RoadmapPanel />
        </div>

      </div>
    </section>
  )
}
