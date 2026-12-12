'use client'

import { Gamepad2, MousePointer2 } from 'lucide-react'
import { spotlightMove } from '@/components/fx/motion-fx'
import { GameLookPreview } from '@/components/visuals/game-idea'
import { GetHomeGame } from '@/components/visuals/get-home-game'
import { moreWork } from '@/lib/site'

const games = moreWork.find((w) => w.slug === 'games')!

/* Work that is not a client product or the agent lab: for now, the night-walk game. */
export function SideProjects() {
  return (
    <section id="side-projects" aria-labelledby="side-projects-title" className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 lg:px-10">
        <div className="mb-10 max-w-[60ch]">
          <h2 id="side-projects-title" className="font-display text-[clamp(2rem,4vw,3.2rem)] font-bold leading-[1.04] tracking-[-0.015em]">
            Side projects. <span className="text-muted-foreground">Ideas I build to play with.</span>
          </h2>
        </div>

        <article
          onPointerMove={spotlightMove}
          className="glass spotlight hud grid gap-3 rounded-2xl p-3 lg:grid-cols-[0.75fr_1.25fr]"
        >
          <div className="flex flex-col p-4 sm:p-6">
            <p className="flex items-center gap-2 font-mono text-xs text-primary">
              <Gamepad2 className="size-4" aria-hidden="true" />
              playable slice
            </p>
            <h3 className="mt-4 font-display text-3xl font-bold sm:text-4xl">{games.title}</h3>
            <p className="mt-3 max-w-[42ch] leading-relaxed text-muted-foreground">{games.description}</p>

            <dl className="mt-6 grid grid-cols-3 gap-2 font-mono">
              {[
                ['goal', 'reach home'],
                ['threat', 'snatchers'],
                ['time', 'late, raining'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border bg-white/[0.02] px-2.5 py-2.5 sm:px-3">
                  <dt className="text-[10px] text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 whitespace-nowrap text-[11px] text-foreground sm:text-xs">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-auto pt-8">
              <p className="font-mono text-[10px] text-muted-foreground">controls</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1">
                  <MousePointer2 className="size-3.5" aria-hidden="true" />
                  pointer / touch
                </span>
                {['W', 'A', 'S', 'D'].map((k) => (
                  <kbd
                    key={k}
                    className="grid h-7 min-w-7 place-items-center rounded-md border border-border bg-white/[0.03] px-1.5 font-mono text-[11px] text-foreground shadow-[inset_0_-2px_0_rgb(255_255_255/0.08)]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-border shadow-[inset_0_0_0_1px_rgb(255_255_255/0.03)]">
            <div className="aspect-square w-full sm:aspect-[16/10]">
              <GetHomeGame />
            </div>
          </div>
        </article>

        {/* What the full game will look like, after the playable slice. */}
        <GameLookPreview className="mt-6" />
      </div>
    </section>
  )
}
