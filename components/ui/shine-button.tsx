import type * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * ShineButton: a dark pill framed by a thin band of light that orbits the edge.
 *
 * Replaces the WebGL buttons (metal-fx ring, venom slime). Those drew into a canvas that was
 * positioned from JavaScript every frame, so on a fast scroll the effect trailed behind the
 * button and the page dropped frames. Here the orbit is one rotating layer clipped by the
 * pill: it runs on the compositor, scrolls with the button, and costs nothing at rest.
 * Hover speeds the orbit up and lifts a soft glow; reduced motion freezes it.
 */

type Props = {
  href: string
  size?: 'sm' | 'md'
  className?: string
  children: React.ReactNode
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children' | 'href'>

const SIZE = {
  sm: 'h-10 px-4 text-sm gap-1.5',
  md: 'h-12 px-6 text-base gap-2',
} as const

export function ShineButton({ href, size = 'md', className, children, ...rest }: Props) {
  return (
    <a
      href={href}
      {...rest}
      className={cn(
        'shine-btn group/shine relative isolate inline-flex shrink-0 overflow-hidden rounded-full p-px font-semibold tracking-[-0.01em] text-white',
        'shadow-[0_8px_30px_-12px_color-mix(in_oklch,var(--primary)_60%,transparent)] transition-[box-shadow,scale] duration-300 ease-out',
        'hover:shadow-[0_10px_40px_-10px_color-mix(in_oklch,var(--primary)_85%,transparent)] active:scale-[0.97]',
        'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
        className,
      )}
    >
      {/* Resting hairline, so the edge never reads as missing between passes of the light. */}
      <span aria-hidden="true" className="absolute inset-0 -z-20 rounded-full bg-white/15" />
      {/* The orbiting light: a square much larger than the pill, spinning around its centre. */}
      <span aria-hidden="true" className="shine-orbit absolute left-1/2 top-1/2 -z-10 aspect-square w-[max(200%,16rem)]" />
      <span
        className={cn(
          'relative inline-flex w-full items-center justify-center rounded-full',
          'bg-[linear-gradient(180deg,color-mix(in_oklch,var(--surface)_80%,white_6%),color-mix(in_oklch,var(--background)_92%,black))]',
          'shadow-[inset_0_1px_0_oklch(1_0_0/12%)] transition-colors duration-300',
          SIZE[size],
        )}
      >
        {children}
      </span>
    </a>
  )
}

export default ShineButton
