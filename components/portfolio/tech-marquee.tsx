import { site } from '@/lib/site'

function Row({ hidden }: { hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center gap-12 pr-12" aria-hidden={hidden || undefined}>
      {site.tech.map((t) => (
        <li key={t.name} className="group/item flex items-center gap-3 text-muted-foreground transition-colors duration-300 hover:text-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://cdn.simpleicons.org/${t.icon}/9ca3af`}
            alt=""
            width={22}
            height={22}
            loading="lazy"
            className="size-[22px] opacity-70 transition-[opacity,filter] duration-300 group-hover/item:opacity-100 group-hover/item:brightness-150 group-hover/item:drop-shadow-[0_0_8px_var(--primary)]"
          />
          <span className="whitespace-nowrap font-mono text-sm">{t.name}</span>
        </li>
      ))}
    </ul>
  )
}

export function TechMarquee() {
  return (
    <section aria-label="Tech stack" className="border-y border-border bg-white/[0.015] py-7">
      <div
        data-swarm-block
        className="group flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]"
      >
        <div className="flex animate-marquee group-hover:[animation-play-state:paused]">
          <Row />
          <Row hidden />
        </div>
      </div>
    </section>
  )
}
