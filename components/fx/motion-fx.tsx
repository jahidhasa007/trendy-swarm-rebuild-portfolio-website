'use client'

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const SPRING = { stiffness: 160, damping: 18, mass: 0.6 }

export function spotlightMove(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${e.clientX - r.left}px`)
  el.style.setProperty('--my', `${e.clientY - r.top}px`)
}

export function Tilt({
  children,
  className,
  max = 8,
}: {
  children: ReactNode
  className?: string
  max?: number
}) {
  const reduce = useReducedMotion()
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), SPRING)
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), SPRING)

  return (
    <motion.div
      className={cn('[transform-style:preserve-3d]', className)}
      style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 1100 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        px.set((e.clientX - r.left) / r.width)
        py.set((e.clientY - r.top) / r.height)
      }}
      onPointerLeave={() => {
        px.set(0.5)
        py.set(0.5)
      }}
    >
      {children}
    </motion.div>
  )
}

export function Magnetic({
  children,
  className,
  strength = 0.3,
}: {
  children: ReactNode
  className?: string
  strength?: number
}) {
  const reduce = useReducedMotion()
  const x = useSpring(0, SPRING)
  const y = useSpring(0, SPRING)

  return (
    <motion.div
      className={cn('inline-flex', className)}
      style={reduce ? undefined : { x, y }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}

export function Counter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-10% 0px' })
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || !inView) return
    if (reduce) {
      el.textContent = `${value}${suffix}`
      return
    }
    const controls = animate(0, value, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = `${Math.round(v)}${suffix}`
      },
    })
    return () => controls.stop()
  }, [inView, reduce, suffix, value])

  return (
    <span ref={ref} className="tabular-nums">
      {value}
      {suffix}
    </span>
  )
}

const GLYPHS = '01<>/{}[]=+*#ABCDEFXYZ'

export function Scramble({ text, className }: { text: string; className?: string }) {
  const [out, setOut] = useState(text)
  const frame = useRef<number | null>(null)

  const run = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let tick = 0
    const total = text.length * 2 + 6
    if (frame.current) cancelAnimationFrame(frame.current)
    const step = () => {
      tick++
      const solved = Math.floor((tick / total) * text.length)
      setOut(
        text
          .split('')
          .map((ch, i) =>
            i < solved || ch === ' ' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(''),
      )
      if (tick < total) frame.current = requestAnimationFrame(step)
      else setOut(text)
    }
    frame.current = requestAnimationFrame(step)
  }

  useEffect(() => () => {
    if (frame.current) cancelAnimationFrame(frame.current)
  }, [])

  return (
    <span className={className} onPointerEnter={run} onFocus={run} aria-label={text}>
      <span aria-hidden="true">{out}</span>
    </span>
  )
}
