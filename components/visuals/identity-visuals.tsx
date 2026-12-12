'use client'

import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------ Holo identity */

const READOUT = [
  ['id', `${site.handle}-01`],
  ['alias', site.alias],
  ['base', site.location],
  ['status', 'building'],
] as const

/** Stands in for the portrait until site.portrait.src is set. */
export function HoloIdentity() {
  return (
    <div className="@container relative size-full overflow-hidden bg-[radial-gradient(75%_60%_at_50%_54%,color-mix(in_oklch,var(--glow)_26%,transparent),transparent_70%),var(--background)]">
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(color-mix(in_oklch,var(--primary)_40%,transparent)_1px,transparent_1.2px)] bg-[size:14px_14px] opacity-40 [mask-image:radial-gradient(60%_50%_at_50%_54%,black,transparent)]"
      />

      <div className="absolute left-1/2 top-[54%] aspect-square w-[74%] -translate-x-1/2 -translate-y-1/2">
        <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-primary/30" />
        <span className="absolute inset-[9%] animate-[spin-slow_18s_linear_infinite_reverse] rounded-full border border-primary/15 [border-top-color:var(--primary)]" />
        <span className="absolute inset-[20%] rounded-full border border-white/10 bg-[radial-gradient(circle_at_50%_35%,color-mix(in_oklch,var(--primary)_16%,var(--surface)),var(--background)_75%)] shadow-[0_0_80px_-20px_var(--primary),inset_0_1px_0_rgb(255_255_255/0.12)]" />
        <span className="absolute inset-0 grid place-items-center">
          <span className="font-display text-[22cqw] font-bold leading-none tracking-[-0.04em] text-foreground">
            J<span className="text-primary">H</span>
          </span>
        </span>
        {[0, 90, 180, 270].map((deg) => (
          <span
            key={deg}
            className="absolute left-1/2 top-1/2 h-[6%] w-px bg-primary/70"
            style={{ transform: `translate(-50%,-50%) rotate(${deg}deg) translateY(-820%)` }}
          />
        ))}
      </div>

      <dl className="absolute inset-x-[7%] top-[5%] grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-white/[0.08] bg-background/60 p-3 font-mono text-[11px] backdrop-blur-sm">
        {READOUT.map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-2">
            <dt className="w-11 shrink-0 text-muted-foreground">{k}</dt>
            <dd className={cn('truncate', k === 'status' ? 'text-primary' : 'text-foreground')}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/* ------------------------------------------------------------- Code profile */

type Tok = [text: string, cls?: string]

const KW = 'text-[color-mix(in_oklch,var(--glow)_70%,white)]'
const STR = 'text-primary'
const KEY = 'text-foreground'
const PUN = 'text-muted-foreground'

const CODE: Tok[][] = [
  [['const ', KW], ['builder', KEY], [' = {', PUN]],
  [['  name', KEY], [': ', PUN], [`'${site.fullName}'`, STR], [',', PUN]],
  [['  alias', KEY], [': ', PUN], [`'${site.alias}'`, STR], [',', PUN]],
  [['  base', KEY], [': ', PUN], [`'${site.location}'`, STR], [',', PUN]],
  [['  stack', KEY], [': [', PUN], ["'Next.js'", STR], [', ', PUN], ["'Supabase'", STR], [', ', PUN], ["'Electron'", STR], ['],', PUN]],
  [['  learns', KEY], [': ', PUN], ["'by building'", STR], [',', PUN]],
  [['}', PUN]],
  [],
  [['ship', KW], ['(builder)', PUN]],
]

const TOTAL = CODE.reduce((n, line) => n + line.reduce((m, [t]) => m + t.length, 0) + 1, 0)

/** Stands in for the workspace photo until site.workspace.src is set. */
export function CodeProfile() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setN(TOTAL)
      return
    }
    if (n >= TOTAL) return
    const id = setTimeout(() => setN((c) => Math.min(TOTAL, c + 2)), 22)
    return () => clearTimeout(id)
  }, [inView, n, reduce])

  let left = n
  const done = n >= TOTAL

  return (
    <div ref={ref} className="flex size-full flex-col overflow-hidden bg-background">
      <div className="flex items-center gap-1 border-b border-border px-3 font-mono text-[11px]">
        <span className="border-b border-primary px-2 py-2.5 text-foreground">profile.ts</span>
        <span className="px-2 py-2.5 text-muted-foreground">ship.ts</span>
        <span className="ml-auto flex items-center gap-1.5 text-muted-foreground">
          <span className={cn('size-1.5 rounded-full', done ? 'bg-primary' : 'bg-amber-300')} />
          {done ? 'compiled' : 'typing'}
        </span>
      </div>
      <pre className="flex-1 overflow-hidden px-1 py-3 font-mono text-[12.5px] leading-[1.75] sm:text-[13px]">
        {CODE.map((line, li) => {
          const len = line.reduce((m, [t]) => m + t.length, 0)
          const startLeft = left
          const visible: Tok[] = []
          for (const [t, c] of line) {
            if (left <= 0) break
            visible.push([t.slice(0, left), c])
            left -= t.length
          }
          left = startLeft - len - 1
          // The caret sits on the line currently being typed.
          const caretHere = !done && startLeft >= 0 && startLeft <= len
          return (
            <div key={li} className="flex">
              <span className="w-8 shrink-0 select-none pr-3 text-right text-muted-foreground/50">{li + 1}</span>
              <code>
                {visible.map(([t, c], ti) => (
                  <span key={ti} className={c}>
                    {t}
                  </span>
                ))}
                {caretHere && <span className="ml-px inline-block h-[1.1em] w-[0.55em] translate-y-[0.2em] animate-caret bg-primary" />}
              </code>
            </div>
          )
        })}
      </pre>
      <div className="flex items-center justify-between border-t border-border px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <span>TypeScript</span>
        <span className={done ? 'text-primary' : undefined}>{done ? '> shipped' : '...'}</span>
      </div>
    </div>
  )
}
