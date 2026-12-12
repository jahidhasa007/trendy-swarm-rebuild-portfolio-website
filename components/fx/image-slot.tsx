import Image from 'next/image'
import type { ReactNode } from 'react'
import type { ImageRef } from '@/lib/site'
import { cn } from '@/lib/utils'

type ImageSlotProps = {
  image: ImageRef
  /** Designed visual shown until `image.src` is set. */
  fallback: ReactNode
  className?: string
  sizes?: string
  priority?: boolean
  imgClassName?: string
}

/** Shows the real image when one is set in lib/site.ts, otherwise the designed fallback. */
export function ImageSlot({ image, fallback, className, sizes = '50vw', priority, imgClassName }: ImageSlotProps) {
  if (image.src) {
    return (
      <div className={cn('relative overflow-hidden bg-surface', className)} style={image.bg ? { backgroundColor: image.bg } : undefined}>
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(image.fit === 'contain' ? 'object-contain' : 'object-cover', imgClassName)}
          style={image.position ? { objectPosition: image.position } : undefined}
        />
      </div>
    )
  }

  return (
    <div role="img" aria-label={image.alt} className={cn('relative overflow-hidden', className)}>
      {fallback}
    </div>
  )
}
