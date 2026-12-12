'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/*
 * Sparkles: a field of tiny twinkling, slowly drifting points (the look of Aceternity's Sparkles).
 *
 * The source ran the full tsParticles engine for this, which cost about 10% of the CPU while
 * either field was on screen and added a large library to the page. This is a small canvas loop
 * with the same props: it draws at 30fps (plenty for a twinkle), only while the canvas is on
 * screen and the tab is visible, and with reduced motion it draws one still frame.
 *
 * `particleDensity` keeps the tsParticles meaning: particles per 800 x 800 px of canvas.
 */

type Props = {
  id?: string
  className?: string
  /** Kept for API compatibility; the canvas is always transparent. */
  background?: string
  minSize?: number
  maxSize?: number
  /** Twinkle speed; higher is faster. */
  speed?: number
  particleColor?: string
  particleDensity?: number
}

type P = { x: number; y: number; r: number; vx: number; vy: number; ph: number; tw: number }

const FRAME_MS = 1000 / 30

export function SparklesCore({
  className,
  minSize = 0.4,
  maxSize = 1,
  speed = 4,
  particleColor = '#ffffff',
  particleDensity = 120,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(devicePixelRatio || 1, 1.5)
    let w = 0
    let h = 0
    let ps: P[] = []
    let raf = 0
    let last = 0
    let visible = false

    const build = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width
      h = r.height
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(400, Math.round((particleDensity * w * h) / (800 * 800)))
      ps = Array.from({ length: count }, () => {
        const a = Math.random() * Math.PI * 2
        const v = 3 + Math.random() * 9 // px per second
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: minSize + Math.random() * (maxSize - minSize),
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          ph: Math.random() * Math.PI * 2,
          tw: (0.6 + Math.random() * 0.8) * speed * 0.35,
        }
      })
    }

    const draw = (dt: number, t: number) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = particleColor
      for (const p of ps) {
        if (!reduce) {
          p.x += p.vx * dt
          p.y += p.vy * dt
          if (p.x < -2) p.x = w + 2
          else if (p.x > w + 2) p.x = -2
          if (p.y < -2) p.y = h + 2
          else if (p.y > h + 2) p.y = -2
        }
        const o = reduce ? 0.6 : 0.1 + 0.9 * (0.5 + 0.5 * Math.sin(p.ph + t * p.tw))
        ctx.globalAlpha = o
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    const loop = (now: number) => {
      raf = 0
      if (!visible || document.hidden) return
      raf = requestAnimationFrame(loop)
      if (now - last < FRAME_MS) return
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      draw(dt, now / 1000)
    }
    const wake = () => {
      if (reduce || raf || !visible || document.hidden) return
      last = 0
      raf = requestAnimationFrame(loop)
    }

    build()
    draw(0, 0)
    setShown(true)

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        wake()
      },
      { rootMargin: '80px 0px' },
    )
    io.observe(canvas)
    const ro = new ResizeObserver(() => {
      build()
      draw(0, last / 1000)
    })
    ro.observe(canvas)
    document.addEventListener('visibilitychange', wake)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', wake)
    }
  }, [minSize, maxSize, speed, particleColor, particleDensity])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn('block transition-opacity duration-1000', shown ? 'opacity-100' : 'opacity-0', className)}
    />
  )
}
