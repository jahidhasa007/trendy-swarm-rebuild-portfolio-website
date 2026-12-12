/* The seven shelves of the skills library, as named on the library itself. */
const SHELVES = [
  { label: 'AI agents', ring: 0, at: 0 },
  { label: 'Dev tools', ring: 0, at: 180 },
  { label: 'Design systems', ring: 1, at: 60 },
  { label: 'Audio & media', ring: 1, at: 180 },
  { label: 'APIs', ring: 1, at: 300 },
  { label: '3D & VFX', ring: 2, at: 120 },
  { label: 'Productivity', ring: 2, at: 300 },
]
const RINGS = [
  { size: 46, speed: 38 },
  { size: 72, speed: 56 },
  { size: 98, speed: 80 },
]

/*
 * A small solar system: rings turn at different speeds and each shelf label rides one, turning
 * back the other way so it stays upright. CSS transforms only; it stands still with reduced motion.
 */
export function SkillsOrbit({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={className ?? 'relative mx-auto aspect-square w-[66%] max-w-[26rem] sm:w-[80%] lg:w-full'}>
      <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_26%,transparent),transparent)] blur-2xl" />
      {RINGS.map((ring, i) => (
        <div
          key={ring.size}
          className="absolute left-1/2 top-1/2 rounded-full border border-dashed border-white/[0.09] motion-safe:animate-[orbit_var(--t)_linear_infinite]"
          style={{
            width: `${ring.size}%`,
            height: `${ring.size}%`,
            translate: '-50% -50%',
            ['--t' as string]: `${ring.speed}s`,
            animationDirection: i % 2 ? 'reverse' : 'normal',
          }}
        >
          {SHELVES.filter((s) => s.ring === i).map((s) => (
            <div key={s.label} className="absolute inset-0" style={{ rotate: `${s.at}deg` }}>
              <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2" style={{ rotate: `${-s.at}deg` }}>
                <span
                  className="block whitespace-nowrap rounded-full border border-white/10 bg-background/80 px-2.5 py-1 font-mono text-[10.5px] text-foreground/80 shadow-[0_6px_20px_-8px_rgb(0_0_0/0.8)] backdrop-blur-sm motion-safe:animate-[orbit_var(--t)_linear_infinite]"
                  style={{ ['--t' as string]: `${ring.speed}s`, animationDirection: i % 2 ? 'normal' : 'reverse' }}
                >
                  <span className="mr-1.5 inline-block size-1.5 rounded-full bg-primary align-middle shadow-[0_0_8px_var(--primary)]" />
                  {s.label}
                </span>
              </div>
            </div>
          ))}
        </div>
      ))}
      {/* A few loose dots on the rings, like small moons. */}
      {[12, 47, 71, 133, 205, 288].map((deg, i) => (
        <div
          key={deg}
          className="absolute left-1/2 top-1/2 motion-safe:animate-[orbit_var(--t)_linear_infinite] motion-reduce:hidden"
          style={{
            width: `${RINGS[i % 3].size}%`,
            height: `${RINGS[i % 3].size}%`,
            translate: '-50% -50%',
            ['--t' as string]: `${RINGS[i % 3].speed * 0.8}s`,
            // Start each moon part-way round its ring.
            animationDelay: `${-(deg / 360) * RINGS[i % 3].speed * 0.8}s`,
          }}
        >
          <span className="absolute left-1/2 top-0 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/40" />
        </div>
      ))}
      <div className="absolute left-1/2 top-1/2 grid size-[24%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-primary/40 bg-[radial-gradient(circle_at_35%_30%,color-mix(in_oklch,var(--primary)_55%,white_10%),color-mix(in_oklch,var(--primary)_22%,var(--background))_70%)] shadow-[0_0_60px_-10px_var(--primary),inset_0_1px_0_rgb(255_255_255/0.25)]">
        <span className="text-center font-display text-[clamp(0.8rem,2.4vw,1.05rem)] font-bold leading-none tracking-wide text-primary-foreground">
          SKILLS
          <span className="mt-1 block font-mono text-[9px] font-normal tracking-[0.14em] opacity-70">.md</span>
        </span>
      </div>
    </div>
  )
}

