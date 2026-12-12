'use client'

import { ArrowUp, ArrowUpRight, Check, Copy, Mail, MessageCircle, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { spotlightMove } from '@/components/fx/motion-fx'
import { ContactForm } from '@/components/portfolio/contact-form'
import { ThrusterButton } from '@/components/ui/thruster-button'
import { site } from '@/lib/site'

const CHANNEL_ICONS = { Email: Mail, WhatsApp: MessageCircle, Facebook: UsersRound } as const

const NEXT_STEPS = [
  'I read every message myself.',
  'I reply by email with questions or a rough plan.',
  'We agree on scope, then I start building.',
]

function useLocalTime() {
  const [time, setTime] = useState<string | null>(null)
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: site.timeZone,
      hour: '2-digit',
      minute: '2-digit',
    })
    const tick = () => setTime(fmt.format(new Date()))
    tick()
    const id = setInterval(tick, 10_000)
    return () => clearInterval(id)
  }, [])
  return time
}

function CopyEmail() {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(site.email)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        } catch {
          window.location.href = `mailto:${site.email}`
        }
      }}
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors duration-300 hover:border-primary/50 hover:text-primary"
      aria-label={copied ? 'Email copied' : 'Copy email address'}
    >
      {copied ? <Check className="size-4 text-primary" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
    </button>
  )
}

/* The footer sits on the home page, so its section links stay on the page. */
const FOOTER_LINKS = [
  { label: 'Work', href: '#work' },
  { label: 'About', href: '#about' },
  { label: 'Services', href: '#services' },
  { label: 'Skills', href: '/skills' },
  { label: 'APIs', href: '/apis' },
  { label: 'MCP server', href: '/skills#mcp' },
  { label: 'News', href: '/news' },
  { label: 'Contact', href: '#contact' },
  { label: 'GitHub', href: site.links.github, external: true },
]

function toTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

function Footer() {
  return (
    <footer
      onPointerMove={spotlightMove}
      onPointerLeave={(e) => e.currentTarget.style.setProperty('--my', '-400px')}
      style={{ '--mx': '50%', '--my': '-400px' } as React.CSSProperties}
      className="relative mt-24 overflow-hidden border-t border-border"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--primary),transparent)] opacity-60"
      />

      {/* The wordmark is also the flight stage: "Back to top" lifts off on thrusters and follows the pointer. */}
      <div className="relative min-h-[17rem] sm:min-h-[21rem]">
        <div aria-hidden="true" data-swarm-block className="pointer-events-none relative select-none">
          <p className="text-center font-display text-[clamp(7rem,30vw,26rem)] font-bold leading-[0.8] tracking-[-0.04em] text-outline [mask-image:linear-gradient(to_bottom,black_35%,transparent)]">
            {site.handle}
          </p>
          <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_30%,transparent_75%)] motion-reduce:hidden">
            <p className="text-center font-display text-[clamp(7rem,30vw,26rem)] font-bold leading-[0.8] tracking-[-0.04em] text-primary/50 [mask-image:radial-gradient(240px_circle_at_var(--mx)_var(--my),black,transparent_70%)]">
              {site.handle}
            </p>
          </div>
        </div>
        <ThrusterButton onClick={toTop} thrust={3000} tilt={12}>
          Back to top
          <ArrowUp className="size-4 text-primary" aria-hidden="true" />
        </ThrusterButton>
      </div>

      <nav aria-label="Footer" className="mx-auto max-w-7xl border-t border-border/60 px-5 py-6 lg:px-10">
        <ul className="flex flex-wrap justify-center gap-x-1 gap-y-1 font-mono text-[13px] sm:justify-start">
          {FOOTER_LINKS.map((l) => (
            <li key={l.label}>
              <a
                href={l.href}
                {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-muted-foreground transition-colors duration-300 hover:bg-white/[0.05] hover:text-foreground"
              >
                {l.label}
                {l.external && (
                  <>
                    <ArrowUpRight className="size-3 opacity-60" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </>
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-border/60 px-5 pb-24 pt-5 text-sm text-muted-foreground sm:flex-row lg:px-10">
        <p>
          &copy; {new Date().getFullYear()} {site.fullName}. All rights reserved.
        </p>
        <p className="font-mono text-xs">
          Designed &amp; built by{' '}
          <a
            href={site.credit.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
          >
            {site.credit.label}<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </div>
    </footer>
  )
}

export function Contact({ map }: { map?: React.ReactNode }) {
  const time = useLocalTime()

  return (
    <>
      <section id="contact" className="relative mx-auto max-w-7xl overflow-x-clip px-5 pt-20 sm:pt-28 lg:px-10">
        <span
          aria-hidden="true"
          data-swarm-ignore
          className="pointer-events-none absolute -top-10 left-1/4 -z-10 size-[44rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_7%,transparent),transparent)]"
        />

        <div className="grid items-center gap-6 lg:grid-cols-2 lg:gap-0">
          <div className="relative z-10">
            <h2 className="font-display text-[clamp(2.5rem,5vw,4.4rem)] font-bold leading-[1] tracking-[-0.015em] text-balance">
              Have something <span className="text-primary text-glow">worth building?</span>
            </h2>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">
              Tell me about your business and what you want to build. Based in {site.location}, working with
              clients anywhere.
            </p>
          </div>

          {map && (
            <div className="relative -mx-5 sm:mx-0 lg:-mr-8">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[10%] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--glow)_14%,transparent),transparent)]"
              />
              <div className="relative [mask-image:radial-gradient(ellipse_78%_70%_at_48%_50%,black_60%,transparent_100%)]">
                {map}
              </div>
              <div className="relative -mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 text-xs text-muted-foreground lg:justify-end lg:pr-16">
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" aria-hidden="true" />
                  Live markets: your regions
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-px w-5 rounded-full bg-primary/50" aria-hidden="true" />
                  Open to clients worldwide
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="relative mt-12 grid rounded-3xl border border-border bg-[linear-gradient(180deg,color-mix(in_oklch,var(--surface)_94%,white),var(--surface))] shadow-[inset_0_1px_0_oklch(1_0_0/8%),0_40px_80px_-40px_oklch(0_0_0/70%)] lg:grid-cols-[0.4fr_0.6fr]">
          <aside className="flex flex-col gap-9 border-b border-border p-6 sm:p-8 lg:border-b-0 lg:border-r lg:p-10">
            <div>
              <p className="flex items-center gap-2.5 text-sm font-medium">
                <span className="size-2 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" aria-hidden="true" />
                {site.available ? 'Taking on new projects' : 'Fully booked for now'}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Local time in {site.location}{' '}
                <span className="font-medium tabular-nums text-foreground" suppressHydrationWarning>
                  {time ?? '--:--'}
                </span>{' '}
                <span className="text-muted-foreground/70">(GMT+6)</span>
              </p>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold">Reach me directly</h3>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {site.socials.map((s) => {
                  const Icon = CHANNEL_ICONS[s.label as keyof typeof CHANNEL_ICONS] ?? ArrowUpRight
                  return (
                    <li key={s.label} className="flex items-center gap-2 py-1">
                      <a
                        href={s.href}
                        target={s.href.startsWith('http') ? '_blank' : undefined}
                        rel="noreferrer"
                        className="group -mx-2 flex min-w-0 flex-1 items-center gap-3.5 rounded-xl px-2 py-2.5 transition-colors duration-300 hover:bg-white/[0.035]"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-background/60 text-primary transition-colors duration-300 group-hover:border-primary/40">
                          <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">{s.label}</span>
                          <span className="block truncate text-[15px] font-medium">{s.value}</span>
                        </span>
                        <ArrowUpRight
                          className="ml-auto size-4 shrink-0 text-muted-foreground transition-[translate,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </a>
                      {s.label === 'Email' && <CopyEmail />}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold">What happens next</h3>
              <ol className="mt-5 grid gap-4">
                {NEXT_STEPS.map((step, i) => (
                  <li key={step} className="flex items-start gap-3.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-primary/40 text-xs font-semibold tabular-nums text-primary">
                      {i + 1}
                    </span>
                    <span className="pt-1 text-sm leading-relaxed text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </aside>

          <div className="p-6 sm:p-8 lg:p-10">
            <ContactForm />
          </div>
        </div>
      </section>
      <Footer />
    </>
  )
}
