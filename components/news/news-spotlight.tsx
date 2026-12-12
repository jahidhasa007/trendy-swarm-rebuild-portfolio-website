'use client'

import { ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Thumb, TimeAgo } from '@/components/news/news-feed'
import type { NewsItem, SourceStatus } from '@/lib/news'
import { cn } from '@/lib/utils'

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const
const SECONDS = 6

/*
 * The home page's top stories, one at a time. The lead changes on its own every few seconds: the
 * progress line under the active row is the timer, so pausing it (hover, focus, off screen, or the
 * pause button) pauses the rotation too. With reduced motion it only changes when picked.
 */
export function NewsSpotlight({ stories, sources, total }: { stories: NewsItem[]; sources: SourceStatus[]; total: number }) {
  const [index, setIndex] = useState(0)
  const [hold, setHold] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [visible, setVisible] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const byId = new Map(sources.map((s) => [s.id, s]))
  const lead = stories[index]
  const leadSource = byId.get(lead.source)
  const paused = hold || stopped || !visible

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden), { threshold: 0.35 })
    const onVis = () => setVisible((v) => v && !document.hidden)
    io.observe(el)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const next = () => setIndex((i) => (i + 1) % stories.length)

  return (
    <div
      ref={rootRef}
      className="mt-14 grid gap-4 lg:grid-cols-12"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHold(false)}
    >
      <a
        href={lead.link}
        {...ext}
        data-swarm-block
        aria-live={paused ? 'polite' : 'off'}
        className="glass-strong group/lead relative flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-3xl lg:col-span-7"
      >
        {/* Every picture is mounted once and cross-faded, so a change never waits for a download. */}
        {stories.map((s, i) => (
          <div
            key={s.id}
            aria-hidden="true"
            className={cn('absolute inset-0 transition-opacity duration-700 ease-out', i === index ? 'opacity-100' : 'opacity-0')}
          >
            <Thumb
              item={s}
              source={byId.get(s.source)}
              big={i === 0}
              className={cn('absolute inset-0 size-full', i === index && 'group-hover/lead:scale-[1.03]')}
            />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/0" />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={lead.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative p-6 sm:p-8"
          >
            <p className="flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-foreground/85">
              <span className="rounded-md bg-primary px-1.5 py-0.5 text-primary-foreground">
                {index === 0 ? 'latest' : `top ${String(index + 1).padStart(2, '0')}`}
              </span>
              {leadSource?.name}
              <span aria-hidden="true">/</span>
              <TimeAgo iso={lead.date} />
            </p>
            <h3 className="mt-4 max-w-[30ch] text-balance font-display text-[clamp(1.6rem,2.8vw,2.4rem)] font-bold leading-[1.08] transition-colors duration-300 group-hover/lead:text-primary">
              {lead.title}
            </h3>
            {lead.summary && <p className="mt-3 line-clamp-2 max-w-[56ch] text-muted-foreground">{lead.summary}</p>}
            <span className="mt-5 flex items-center gap-1.5 text-sm font-medium">
              Read on {leadSource?.name}
              <ArrowUpRight
                className="size-4 text-primary transition-transform duration-300 group-hover/lead:-translate-y-0.5 group-hover/lead:translate-x-0.5"
                aria-hidden="true"
              />
              <span className="sr-only"> (opens in a new tab)</span>
            </span>
          </motion.div>
        </AnimatePresence>

        {/* Dots for where the rotation is, on the picture. */}
        <span aria-hidden="true" className="absolute right-5 top-5 flex gap-1.5 rounded-full bg-background/60 px-2.5 py-2 backdrop-blur-md">
          {stories.map((s, i) => (
            <span
              key={s.id}
              className={cn('h-1.5 rounded-full transition-all duration-500', i === index ? 'w-5 bg-primary' : 'w-1.5 bg-white/30')}
            />
          ))}
        </span>
      </a>

      <div data-swarm-block className="glass-strong flex flex-col rounded-3xl p-3 sm:p-4 lg:col-span-5">
        <div className="flex items-center justify-between px-3 pb-2 pt-1 font-mono text-[11px] text-muted-foreground">
          <span>top stories</span>
          <button
            type="button"
            onClick={() => setStopped((v) => !v)}
            aria-label={stopped ? 'Play the top stories' : 'Pause the top stories'}
            className="grid size-7 place-items-center rounded-lg transition-colors hover:bg-white/[0.06] hover:text-foreground motion-reduce:hidden"
          >
            {stopped ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          </button>
        </div>
        <ol>
          {stories.map((item, n) => {
            const s = byId.get(item.source)
            const on = n === index
            return (
              <li key={item.id} className="relative">
                <a
                  href={item.link}
                  {...ext}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setIndex(n)}
                  onFocus={() => setIndex(n)}
                  aria-current={on ? 'true' : undefined}
                  className={cn(
                    'group/row relative flex gap-4 overflow-hidden rounded-2xl px-3 py-3 transition-colors duration-300',
                    on ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]',
                  )}
                >
                  <span
                    className={cn(
                      'w-6 shrink-0 pt-0.5 font-mono text-[11px] tabular-nums transition-colors duration-300',
                      on ? 'text-primary' : 'text-muted-foreground/60',
                    )}
                    aria-hidden="true"
                  >
                    {String(n + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                      <span className="text-foreground/80">{s?.name}</span>
                      <span aria-hidden="true">/</span>
                      <TimeAgo iso={item.date} />
                    </span>
                    <span
                      className={cn(
                        'mt-1 line-clamp-2 block text-pretty text-[15px] font-medium leading-snug transition-colors duration-300',
                        on ? 'text-foreground' : 'text-foreground/75 group-hover/row:text-foreground',
                      )}
                    >
                      {item.title}
                    </span>
                  </span>
                  <ArrowUpRight
                    className={cn('mt-0.5 size-4 shrink-0 transition-opacity duration-300', on ? 'text-primary opacity-100' : 'opacity-0')}
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in a new tab)</span>
                  {/* The timer: when this line fills, the next story takes the lead. */}
                  {on && (
                    <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-px overflow-hidden rounded-full bg-white/[0.06]">
                      <span
                        key={`${item.id}-${index}`}
                        onAnimationEnd={next}
                        className="block h-full origin-left bg-primary shadow-[0_0_8px_var(--primary)] motion-safe:animate-[news-progress_var(--t)_linear_forwards] motion-reduce:hidden"
                        style={{ ['--t' as string]: `${SECONDS}s`, animationPlayState: paused ? 'paused' : 'running' }}
                      />
                    </span>
                  )}
                </a>
              </li>
            )
          })}
        </ol>
        <Link
          href="/news"
          className="group/all mt-auto flex items-center justify-between rounded-2xl bg-primary px-5 py-4 font-medium text-primary-foreground transition-[filter,transform] duration-300 hover:brightness-110 active:scale-[0.99]"
        >
          <span>
            Open the newsfeed
            <span className="ml-2 font-mono text-xs opacity-70">{total} stories</span>
          </span>
          <ArrowRight className="size-4 transition-transform duration-300 group-hover/all:translate-x-1" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
