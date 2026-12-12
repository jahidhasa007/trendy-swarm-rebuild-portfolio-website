'use client'

import { ImageSlot } from '@/components/fx/image-slot'
import { spotlightMove } from '@/components/fx/motion-fx'
import { CodeProfile } from '@/components/visuals/identity-visuals'
import { site } from '@/lib/site'

export function About() {
  return (
    <section id="about" className="mx-auto max-w-7xl px-5 py-20 sm:py-28 lg:px-10">
      <h2 className="max-w-4xl text-balance font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.015em]">
        Self-taught. <span className="whitespace-nowrap">Customer-first.</span>{' '}
        <span className="whitespace-nowrap text-muted-foreground">Built by doing.</span>
      </h2>

      <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <article
          onPointerMove={spotlightMove}
          className="glass spotlight flex flex-col rounded-2xl p-7 sm:p-9 lg:col-span-7"
        >
          <div className="flex flex-col gap-5 text-[17px] leading-relaxed text-muted-foreground">
            {site.bio.map((p, i) => (
              <p key={i} className={i === 0 ? 'text-xl leading-snug text-foreground' : undefined}>
                {p}
              </p>
            ))}
          </div>

          <div className="mt-8 border-t border-border pt-6">
            <p className="font-mono text-[11px] text-primary">off the clock</p>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{site.beyond}</p>
          </div>

          <div className="mt-auto flex flex-wrap gap-2 pt-8">
            {site.roles.map((r) => (
              <span key={r} className="rounded-md border border-border bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-muted-foreground">
                {r}
              </span>
            ))}
          </div>
        </article>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="glass hud overflow-hidden rounded-2xl p-2">
            <ImageSlot image={site.workspace} fallback={<CodeProfile />} className="aspect-[4/3] rounded-xl" sizes="(min-width: 1024px) 34vw, 90vw" />
          </div>

          <figure className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-primary/25 bg-[radial-gradient(120%_100%_at_100%_0%,color-mix(in_oklch,var(--glow)_18%,transparent),transparent_60%)] p-7">
            <span aria-hidden="true" className="font-display text-6xl leading-none text-primary/70">
              &ldquo;
            </span>
            <blockquote className="mt-2 text-xl font-medium leading-snug text-foreground">{site.philosophyBody}</blockquote>
            <figcaption className="mt-5 font-mono text-[11px] text-muted-foreground">the rule every build follows</figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
