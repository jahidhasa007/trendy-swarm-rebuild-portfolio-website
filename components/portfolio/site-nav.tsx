'use client'

import { ArrowRight, ArrowUpRight, Braces, Menu, Newspaper, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Scramble } from '@/components/fx/motion-fx'
import { ThemeOrb } from '@/components/fx/theme-orb'
import { GithubMark } from '@/components/ui/github-mark'
import { ShineButton } from '@/components/ui/shine-button'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'

/* Sections of the home page. The wordmark already goes back to the top. */
const LINKS = [
  { id: 'work', label: 'Work' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Services' },
]

/* Links that leave the one-page flow: the newsfeed page and the skills library. */
const EXTRA = [
  { id: 'news', label: 'News', href: '/news', external: false },
  { id: 'skills', label: 'Skills', href: '/skills', external: false },
  { id: 'apis', label: 'APIs', href: '/apis', external: false },
] as const

export function SiteNav() {
  const pathname = usePathname()
  const home = pathname === '/'
  // On other pages the section links lead back to the home page.
  const to = (id: string) => (home ? `#${id}` : id === 'top' ? '/' : `/#${id}`)
  const [active, setActive] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!home) {
      setActive(
        pathname.startsWith('/skills') ? 'skills' : pathname.startsWith('/news') ? 'news' : pathname.startsWith('/apis') ? 'apis' : null,
      )
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    // Every section is watched, so a link only lights up while its own section is on screen.
    for (const id of ['top', 'work', 'lab', 'side-projects', 'about', 'services', 'open-source', 'latest-news', 'contact']) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [home, pathname])

  return (
    <header className="fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
      {/* Phones: the page dims and blurs behind the open menu; a tap outside closes it. */}
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 -z-10 bg-[color-mix(in_oklch,var(--background)_70%,transparent)] backdrop-blur-md md:hidden"
          />
        )}
      </AnimatePresence>
      <nav
        ref={navRef}
        aria-label="Primary"
        className="glass-strong relative flex h-14 w-full max-w-5xl items-center justify-between gap-4 rounded-2xl pl-3 pr-2"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-4 bottom-0 h-px overflow-hidden rounded-full">
          <motion.span
            style={{ scaleX: progress }}
            className="block h-full origin-left bg-gradient-to-r from-transparent via-primary to-primary shadow-[0_0_8px_var(--primary)]"
          />
        </span>
        <div className="flex items-center gap-2">
          <ThemeOrb />
          {/* Wordmark: the letters open up on hover and the lit square reads as a cursor. */}
          <a
            href={home ? '#top' : '/'}
            aria-label={home ? `${site.handle}, back to top` : `${site.handle}, home`}
            className="group/logo flex items-center gap-2.5 rounded-lg py-1 pr-1"
          >
            <span className="flex items-baseline font-display text-[19px] font-bold leading-none tracking-[0.16em] text-foreground transition-[letter-spacing] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover/logo:tracking-[0.24em]">
              {site.handle}
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block size-[5px] translate-y-[-1px] rounded-[1.5px] bg-primary shadow-[0_0_10px_var(--primary)] transition-transform duration-500 group-hover/logo:scale-125"
              />
            </span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-white/15 xl:block" />
            <span aria-hidden="true" className="hidden font-mono text-[10.5px] leading-none text-muted-foreground xl:block">
              ai builder
            </span>
          </a>
        </div>

        <ul className="hidden items-center gap-0.5 md:flex">
          {LINKS.map((link) => (
            <li key={link.id}>
              <a
                href={to(link.id)}
                aria-current={active === link.id ? 'true' : undefined}
                className={cn(
                  'relative rounded-lg px-3.5 py-2 font-mono text-[13px] transition-colors duration-300',
                  active === link.id
                    ? 'bg-white/[0.07] text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Scramble text={link.label} />
              </a>
            </li>
          ))}
          <li aria-hidden="true" className="mx-1.5 h-4 w-px bg-white/10" />
          {EXTRA.map((link) => (
            <li key={link.id}>
              <a
                href={link.href}
                {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                aria-current={active === link.id ? 'page' : undefined}
                className={cn(
                  'group/x relative flex items-center gap-1 rounded-lg px-3 py-2 font-mono text-[13px] transition-colors duration-300',
                  active === link.id
                    ? 'bg-white/[0.07] text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {link.id === 'news' && (
                  <span className="relative mr-0.5 flex size-1.5" aria-hidden="true">
                    <span className="absolute inset-0 animate-ping rounded-full bg-primary/60 motion-reduce:hidden" />
                    <span className="relative size-1.5 rounded-full bg-primary" />
                  </span>
                )}
                <Scramble text={link.label} />
                {link.external && (
                  <ArrowUpRight
                    className="size-3 opacity-50 transition-[transform,opacity] duration-300 group-hover/x:-translate-y-px group-hover/x:translate-x-px group-hover/x:opacity-100"
                    aria-hidden="true"
                  />
                )}
                {link.external && <span className="sr-only"> (opens in a new tab)</span>}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <a
            href={site.links.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repositories (opens in a new tab)"
            title="GitHub"
            className="hidden size-10 place-items-center rounded-lg text-muted-foreground transition-[color,background-color,transform] duration-300 hover:bg-white/[0.06] hover:text-foreground active:scale-95 sm:grid"
          >
            <GithubMark className="size-[18px]" />
          </a>
          <ShineButton href={to('contact')} size="sm" className="max-[380px]:[&>span:last-child]:px-3">
            Start a project
            <ArrowUpRight
              className="size-4 text-primary transition-transform duration-300 group-hover/shine:-translate-y-0.5 group-hover/shine:translate-x-0.5"
              aria-hidden="true"
            />
          </ShineButton>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className={cn(
              'relative grid size-10 place-items-center rounded-lg border text-foreground transition-colors duration-300 md:hidden',
              open ? 'border-primary/40 bg-white/[0.05]' : 'border-border hover:border-primary/50',
            )}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={open ? 'x' : 'menu'}
                initial={{ opacity: 0, rotate: -45, scale: 0.6 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 45, scale: 0.6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="grid place-items-center"
              >
                {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              id="mobile-menu"
              initial={{ opacity: 0, y: -10, scale: 0.97, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8, scale: 0.98, filter: 'blur(4px)' }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-0 top-[calc(100%+0.5rem)] origin-top overflow-hidden rounded-2xl border border-white/[0.08] bg-[linear-gradient(180deg,color-mix(in_oklch,var(--surface)_92%,white_3%),var(--background))] p-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_30px_60px_-20px_rgb(0_0_0/0.85)] md:hidden"
            >
              {/* A soft wash of the theme colour behind the links. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_16%,transparent),transparent)]"
              />
              <ul className="relative flex flex-col">
                {[...LINKS, { id: 'contact', label: 'Contact' }].map((link, i) => {
                  const on = active === link.id
                  return (
                    <motion.li
                      key={link.id}
                      initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{ delay: 0.05 + 0.045 * i, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="border-b border-white/[0.05] last:border-b-0"
                    >
                      <a
                        href={to(link.id)}
                        onClick={() => setOpen(false)}
                        aria-current={on ? 'true' : undefined}
                        className="group/m flex items-center gap-4 rounded-xl px-3 py-3.5 transition-colors duration-300 active:bg-white/[0.05]"
                      >
                        <span className={cn('w-6 font-mono text-[11px] tabular-nums', on ? 'text-primary' : 'text-muted-foreground/70')}>
                          0{i + 1}
                        </span>
                        <span
                          className={cn(
                            'flex-1 font-display text-[1.35rem] font-semibold tracking-[-0.015em] transition-colors duration-300',
                            on ? 'text-primary' : 'text-foreground group-hover/m:text-primary',
                          )}
                        >
                          {link.label}
                        </span>
                        {on ? (
                          <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" aria-hidden="true" />
                        ) : (
                          <ArrowRight
                            className="size-4 -translate-x-1 text-muted-foreground/60 transition-[transform,color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] group-hover/m:translate-x-0 group-hover/m:text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </a>
                    </motion.li>
                  )
                })}
              </ul>
              <div className="relative mt-2 grid grid-cols-2 gap-1.5">
                {[
                  { id: 'news', label: 'News', href: '/news', external: false, icon: <Newspaper className="size-4" /> },
                  { id: 'skills', label: 'Skills', href: '/skills', external: false, icon: <Sparkles className="size-4" /> },
                  { id: 'apis', label: 'APIs', href: '/apis', external: false, icon: <Braces className="size-4" /> },
                  { id: 'github', label: 'GitHub', href: site.links.github, external: true, icon: <GithubMark className="size-4" /> },
                ].map((x, i) => (
                  <motion.a
                    key={x.label}
                    href={x.href}
                    {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    onClick={() => setOpen(false)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.24 + 0.04 * i, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      'group/t flex items-center gap-2.5 rounded-xl border px-3.5 py-3 font-mono text-[13px] transition-[color,background-color,border-color] duration-300 active:scale-[0.98]',
                      active === x.id
                        ? 'border-primary/30 bg-primary/[0.08] text-primary'
                        : 'border-white/[0.06] bg-white/[0.025] text-foreground hover:border-white/[0.12] hover:bg-white/[0.05]',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'transition-colors duration-300',
                        active === x.id ? 'text-primary' : 'text-muted-foreground group-hover/t:text-primary',
                      )}
                    >
                      {x.icon}
                    </span>
                    {x.label}
                    {x.id === 'news' && (
                      <span className="relative ml-auto flex size-1.5" aria-hidden="true">
                        <span className="absolute inset-0 animate-ping rounded-full bg-primary/60 motion-reduce:hidden" />
                        <span className="relative size-1.5 rounded-full bg-primary" />
                      </span>
                    )}
                    {x.external && <ArrowUpRight className="ml-auto size-3.5 opacity-60" aria-hidden="true" />}
                    {x.external && <span className="sr-only"> (opens in a new tab)</span>}
                  </motion.a>
                ))}
              </div>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4, duration: 0.4 }}
                className="relative mt-2 flex items-center justify-between gap-3 px-3 pb-1 pt-2 font-mono text-[11px] text-muted-foreground"
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" aria-hidden="true" />
                  {site.available ? 'Available for new projects' : 'Currently booked'}
                </span>
                <span>{site.location}</span>
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  )
}
