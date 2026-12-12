'use client'

/**
 * MetalButton (Spectrum UI): a pill framed by a live liquid-metal ring from `metal-fx`
 * (Jakub Antalík, MIT, https://metal.jakubantalik.com). One shared WebGL shader paints every
 * ring on the page and pauses off screen.
 *
 * Changes from the source, for this site:
 * - The site is dark-only, so the theme is pinned to "dark" and the `use-surface-theme` helper
 *   is not needed (no light/dark class detection).
 * - `href` renders an <a> instead of a <button>, so it can be a real in-page link.
 * - The label is white with the theme colour on hover, over a faint glass fill, instead of
 *   neutral-900 / white.
 * - `reflectionTargets` is passed through, so the metal can catch on a neighbouring surface.
 * - Visible focus ring in the theme colour (the source hid the outline).
 * - The ring mounts after hydration: metal-fx renders different markup on the server and in the
 *   browser, which broke hydration. Until then the same pill shows with a plain hairline border.
 * - metal-fx itself is fetched after hydration, keeping it out of the first JS bundle.
 */

import * as React from 'react'
import type { MetalFxPreset, MetalFxReflectionTarget } from 'metal-fx'
import { cn } from '@/lib/utils'

type Common = {
  /** Metal palette. Default "chromatic" */
  preset?: MetalFxPreset
  /** Ring intensity 0–1. Default 1 */
  strength?: number
  /** Pill height and type size. Default "md" */
  size?: 'sm' | 'md' | 'lg'
  /** Freeze the shader on its current frame */
  paused?: boolean
  /** Surfaces that catch a soft reflection of the ring */
  reflectionTargets?: ReadonlyArray<MetalFxReflectionTarget>
  className?: string
  wrapperClassName?: string
  children?: React.ReactNode
}

type AsButton = Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & { href?: undefined }
type AsLink = Common & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children'> & { href: string }

export type MetalButtonProps = AsButton | AsLink

type MetalFxType = typeof import('metal-fx').MetalFx
let metalLoad: Promise<MetalFxType> | null = null
const loadMetal = () => (metalLoad ??= import('metal-fx').then((m) => m.MetalFx))

const SIZE = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-13 px-7 text-base',
} as const

export function MetalButton(props: MetalButtonProps) {
  const {
    preset = 'chromatic',
    strength = 1,
    size = 'md',
    paused = false,
    reflectionTargets,
    className,
    wrapperClassName,
    children,
    ...rest
  } = props

  const cls = cn(
    'group/metal inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] text-white',
    'bg-white/[0.03] transition-[scale,background-color,color] duration-200 ease-out',
    'hover:bg-white/[0.06] active:scale-[0.97]',
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-60',
    SIZE[size],
    className,
  )

  const [MetalFx, setMetalFx] = React.useState<MetalFxType | null>(null)
  React.useEffect(() => {
    let alive = true
    loadMetal().then((C) => alive && setMetalFx(() => C))
    return () => {
      alive = false
    }
  }, [])
  const mounted = MetalFx !== null

  const host =
    'href' in rest && rest.href !== undefined ? (
      <a {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)} className={cn(cls, !mounted && 'border border-white/15')}>
        {children}
      </a>
    ) : (
      <button
        type="button"
        {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        className={cn(cls, !mounted && 'border border-white/15')}
      >
        {children}
      </button>
    )

  if (!MetalFx) return <span className={cn('inline-flex', wrapperClassName)}>{host}</span>

  return (
    <MetalFx
      variant="button"
      preset={preset}
      theme="dark"
      strength={strength}
      paused={paused}
      reflectionTargets={reflectionTargets}
      className={cn('inline-flex', wrapperClassName)}
    >
      {host}
    </MetalFx>
  )
}

export default MetalButton
