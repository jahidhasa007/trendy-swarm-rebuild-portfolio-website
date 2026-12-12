'use client'

import { useEffect, useRef } from 'react'

type Node = { x: number; y: number; vx: number; vy: number; r: number }

const LINK = 130
const POINTER_LINK = 190

export function NeuralField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const pointer = { x: -9999, y: -9999, active: false }
    let nodes: Node[] = []
    let w = 0
    let h = 0
    let frame = 0
    let visible = true
    let rgb = '200, 245, 66'
    const readColor = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--primary-rgb').trim()
      if (v) rgb = v.split(/\s+/).join(', ')
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(90, (w * h) / 16000))
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.4 + 0.6,
      }))
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const n of nodes) {
        if (!reduce) {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > w) n.vx *= -1
          if (n.y < 0 || n.y > h) n.vy *= -1
        }
        if (pointer.active) {
          const dx = pointer.x - n.x
          const dy = pointer.y - n.y
          const d = Math.hypot(dx, dy)
          if (d < POINTER_LINK && d > 1) {
            n.x -= (dx / d) * 0.35
            n.y -= (dy / d) * 0.35
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (d < LINK) {
            ctx.strokeStyle = `rgba(${rgb}, ${(1 - d / LINK) * 0.18})`
            ctx.lineWidth = 0.7
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
        if (pointer.active) {
          const d = Math.hypot(a.x - pointer.x, a.y - pointer.y)
          if (d < POINTER_LINK) {
            ctx.strokeStyle = `rgba(${rgb}, ${(1 - d / POINTER_LINK) * 0.6})`
            ctx.lineWidth = 0.9
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(pointer.x, pointer.y)
            ctx.stroke()
          }
        }
        const lit = pointer.active && Math.hypot(a.x - pointer.x, a.y - pointer.y) < POINTER_LINK
        ctx.fillStyle = lit ? `rgba(${rgb}, 1)` : `rgba(${rgb}, 0.35)`
        ctx.beginPath()
        ctx.arc(a.x, a.y, lit ? a.r + 0.8 : a.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Only schedules frames while the canvas is on screen and the tab is visible.
    const loop = () => {
      frame = 0
      if (!visible || document.hidden) return
      draw()
      frame = requestAnimationFrame(loop)
    }
    const wake = () => {
      if (!frame && !reduce && visible && !document.hidden) frame = requestAnimationFrame(loop)
    }

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.x = e.clientX - rect.left
      pointer.y = e.clientY - rect.top
      pointer.active = pointer.y >= 0 && pointer.y <= rect.height
    }
    const onLeave = () => {
      pointer.active = false
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })
    io.observe(canvas)

    const onTheme = () => {
      readColor()
      if (reduce) draw()
    }
    readColor()
    resize()
    if (reduce) draw()
    else loop()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('portfolio:theme', onTheme)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)

    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('portfolio:theme', onTheme)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" data-swarm-ignore className={className} />
}
