'use client'

import { Home, Play, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

type Phase = 'attract' | 'playing' | 'over'
type Result = 'home' | 'snatched' | null

const BEST_KEY = 'portfolio:best-home'

/* ── The block: a 16 × 10 grid of lanes between buildings, seen from above. ── */
const COLS = 16
const ROWS = 10
const BLOCKED = new Set(['6,4', '6,5', '10,3', '11,3', '12,7', '12,8', '1,6', '2,6', '4,0', '5,0', '13,9', '14,9', '9,1', '9,2'])
const ALLEYS = new Set(['7,1', '8,1', '13,4', '14,4', '4,7', '5,7'])
const walkable = (x: number, y: number) => {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false
  const k = `${x},${y}`
  if (ALLEYS.has(k)) return true
  if (BLOCKED.has(k)) return false
  return x % 3 === 0 || y % 3 === 0
}
const START = { x: 0.5, y: 9.5 }
const HOME = { x: 15.5, y: 0.5 }
/* Streetlights, in cell centres. Light is safety: you see further, but so do they. */
const LAMPS = [
  [3, 3],
  [9, 3],
  [6, 6],
  [12, 6],
  [15, 3],
  [0, 6],
  [9, 9],
  [3, 9],
].map(([x, y]) => ({ x: x + 0.5, y: y + 0.5, flicker: Math.random() }))
/* Scenery: parked CNGs and rickshaws against the curb, [x, y, kind, angle]. They do not block. */
const PARKED: [number, number, 'cng' | 'rickshaw', number][] = [
  [3.2, 1.6, 'cng', Math.PI / 2],
  [6.75, 8.3, 'rickshaw', -Math.PI / 2],
  [10.4, 6.25, 'cng', 0],
  [13.2, 3.75, 'rickshaw', Math.PI],
  [1.4, 3.75, 'rickshaw', 0],
  [15.25, 7.6, 'cng', Math.PI / 2],
  [7.6, 0.25, 'rickshaw', Math.PI],
]
/* Overhead wire bundles, endpoints on rooftops either side of a lane. */
const WIRES = [
  [2.2, 2.6, 4.1, 2.9],
  [5.6, 1.4, 7.5, 2.2],
  [8.7, 4.4, 10.3, 4.2],
  [1.5, 7.6, 1.8, 5.4],
  [10.6, 7.3, 11.4, 5.7],
  [11.5, 1.6, 13.5, 1.4],
  [4.5, 8.4, 5.4, 5.4],
]
const MUGGER_STARTS = [
  [9, 6],
  [12, 3],
  [6, 0],
  [15, 6],
  [3, 4],
]

const PLAYER_R = 0.26
const MUGGER_R = 0.3
const SPEED = 3.3
const PATROL = 1.45
const CHASE = 2.85

type Vec = { x: number; y: number }

const YOU = { coat: '#3a4258', coatHi: '#6b7694', skin: '#c99a78', hair: '#15110f', hairHi: '#3a302a', hood: false, pants: '#1d2230', bag: '#20242f' }
const HOODIE = { coat: '#1b1a20', coatHi: '#3a3842', skin: '#8f654c', hair: '#0d0b0a', hairHi: '#2a2622', hood: true, pants: '#121216' }
const JACKET = { coat: '#2b231e', coatHi: '#4d3f35', skin: '#a1714f', hair: '#0f0c0a', hairHi: '#2e2621', hood: false, pants: '#17171c' }
type Mugger = Vec & {
  path: Vec[]
  mode: 'patrol' | 'chase'
  sus: number
  lost: number
  repath: number
  ember: number
  face: number
  walk: number
  look: number
}

/* Breadth-first path over lane cells, as cell centres. */
function pathTo(from: Vec, to: Vec): Vec[] {
  const sx = Math.floor(from.x)
  const sy = Math.floor(from.y)
  const tx = Math.floor(to.x)
  const ty = Math.floor(to.y)
  if (!walkable(tx, ty)) return []
  const prev = new Map<number, number>()
  const key = (x: number, y: number) => y * COLS + x
  const q = [key(sx, sy)]
  prev.set(q[0], -1)
  for (let i = 0; i < q.length; i++) {
    const k = q[i]
    if (k === key(tx, ty)) break
    const x = k % COLS
    const y = (k / COLS) | 0
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx
      const ny = y + dy
      const nk = key(nx, ny)
      if (walkable(nx, ny) && !prev.has(nk)) {
        prev.set(nk, k)
        q.push(nk)
      }
    }
  }
  const out: Vec[] = []
  let k = key(tx, ty)
  if (!prev.has(k)) return []
  while (k !== -1 && k !== key(sx, sy)) {
    out.unshift({ x: (k % COLS) + 0.5, y: ((k / COLS) | 0) + 0.5 })
    k = prev.get(k)!
  }
  return out
}

/* Is the straight line between two points clear of buildings? */
function sight(a: Vec, b: Vec) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const n = Math.ceil(d * 4)
  for (let i = 1; i < n; i++) {
    const t = i / n
    if (!walkable(Math.floor(a.x + (b.x - a.x) * t), Math.floor(a.y + (b.y - a.y) * t))) return false
  }
  return true
}

/* Move a circle, sliding along walls one axis at a time. */
function move(p: Vec, dx: number, dy: number, r: number) {
  const free = (x: number, y: number) =>
    walkable(Math.floor(x - r), Math.floor(y - r)) &&
    walkable(Math.floor(x + r), Math.floor(y - r)) &&
    walkable(Math.floor(x - r), Math.floor(y + r)) &&
    walkable(Math.floor(x + r), Math.floor(y + r))
  if (free(p.x + dx, p.y)) p.x += dx
  if (free(p.x, p.y + dy)) p.y += dy
}

/* Turn an angle toward a target angle the short way round. */
function turn(a: number, b: number, k: number) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, k)
}

/*
 * A person seen from straight above: soft shadow, legs and arms swinging with the walk, shoulders,
 * and a head. Drawn in the person's own frame, facing +x. `s` is the shoulder width in pixels.
 */
type Look = { coat: string; coatHi: string; skin: string; hair: string; hairHi: string; hood: boolean; pants: string; bag?: string }
function drawPerson(c: CanvasRenderingContext2D, x: number, y: number, face: number, walk: number, s: number, look: Look, moving: boolean) {
  const swing = moving ? Math.sin(walk * 9) : 0
  c.save()
  c.translate(x, y)
  // contact shadow, slightly offset away from the street lights above
  const sh = c.createRadialGradient(s * 0.08, s * 0.1, 0, s * 0.08, s * 0.1, s * 0.55)
  sh.addColorStop(0, 'rgba(0, 0, 0, 0.5)')
  sh.addColorStop(1, 'rgba(0, 0, 0, 0)')
  c.fillStyle = sh
  c.beginPath()
  c.arc(s * 0.08, s * 0.1, s * 0.55, 0, Math.PI * 2)
  c.fill()
  c.rotate(face)
  // legs: step forward and back
  c.fillStyle = look.pants
  for (const side of [-1, 1]) {
    const step = swing * side * s * 0.3
    c.beginPath()
    c.ellipse(step + s * 0.04, side * s * 0.13, s * 0.17, s * 0.09, 0, 0, Math.PI * 2)
    c.fill()
  }
  // arms swing opposite to the legs
  for (const side of [-1, 1]) {
    const arm = -swing * side * s * 0.22
    c.fillStyle = look.coat
    c.beginPath()
    c.ellipse(arm, side * s * 0.36, s * 0.17, s * 0.085, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = look.skin
    c.beginPath()
    c.arc(arm + s * 0.16, side * s * 0.36, s * 0.055, 0, Math.PI * 2)
    c.fill()
  }
  // shoulders and back, lit from above
  const g = c.createLinearGradient(-s * 0.2, -s * 0.4, s * 0.2, s * 0.4)
  g.addColorStop(0, look.coatHi)
  g.addColorStop(1, look.coat)
  c.fillStyle = g
  c.beginPath()
  c.ellipse(0, 0, s * 0.21, s * 0.4, 0, 0, Math.PI * 2)
  c.fill()
  if (look.bag) {
    c.fillStyle = look.bag
    c.beginPath()
    c.roundRect(-s * 0.36, -s * 0.24, s * 0.2, s * 0.48, s * 0.07)
    c.fill()
    c.fillStyle = 'rgba(255, 255, 255, 0.08)'
    c.fillRect(-s * 0.34, -s * 0.2, s * 0.05, s * 0.4)
  }
  // head: hair or hood, with a sliver of face toward the front
  if (look.hood) {
    c.fillStyle = look.coat
    c.beginPath()
    c.ellipse(-s * 0.02, 0, s * 0.2, s * 0.19, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = 'rgba(0, 0, 0, 0.55)'
    c.beginPath()
    c.ellipse(s * 0.1, 0, s * 0.07, s * 0.11, 0, 0, Math.PI * 2)
    c.fill()
  } else {
    c.fillStyle = look.skin
    c.beginPath()
    c.arc(s * 0.05, 0, s * 0.15, 0, Math.PI * 2)
    c.fill()
    const hg = c.createRadialGradient(-s * 0.05, -s * 0.05, 0, -s * 0.02, 0, s * 0.16)
    hg.addColorStop(0, look.hairHi)
    hg.addColorStop(1, look.hair)
    c.fillStyle = hg
    c.beginPath()
    c.ellipse(-s * 0.02, 0, s * 0.15, s * 0.16, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

function randomLane(): Vec {
  for (;;) {
    const x = (Math.random() * COLS) | 0
    const y = (Math.random() * ROWS) | 0
    if (walkable(x, y)) return { x: x + 0.5, y: y + 0.5 }
  }
}

/**
 * Get home through the city. Late night, rain, and snatchers walking the lanes. Reach the
 * glowing door at the top right without being caught. Streetlights let you see, and let them see
 * you. Attract mode walks itself home.
 */
export function GetHomeGame() {
  const ref = useRef<HTMLCanvasElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const phaseRef = useRef<Phase>('attract')
  const keys = useRef({ up: false, down: false, left: false, right: false })
  const resetRef = useRef<() => void>(() => {})
  const [phase, setPhase] = useState<Phase>('attract')
  const [result, setResult] = useState<Result>(null)
  const [time, setTime] = useState(0)
  const [best, setBest] = useState(0)
  const [spotted, setSpotted] = useState(false)

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0)
    } catch {}
  }, [])

  const start = useCallback(() => {
    setResult(null)
    setSpotted(false)
    phaseRef.current = 'playing'
    setPhase('playing')
    resetRef.current()
    ref.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const bg = document.createElement('canvas')
    const dark = document.createElement('canvas')
    const fg = document.createElement('canvas')
    const bctx = bg.getContext('2d')!
    const fctx = fg.getContext('2d')!
    const dctx = dark.getContext('2d')!
    let w = 0
    let h = 0
    let cs = 0
    let ox = 0
    let oy = 0
    let rgb = '188, 166, 255'
    let frame = 0
    let visible = false
    let last = 0
    let t = 0
    let elapsed = 0
    let flash = 0
    let nextFlash = 6
    let endTimer = 0
    let wasSpotted = false
    let bestT = 0
    try {
      bestT = Number(localStorage.getItem(BEST_KEY)) || 0
    } catch {}
    let target: Vec | null = null
    const player: Vec & { face: number; walk: number; path: Vec[] } = { ...START, face: -Math.PI / 2, walk: 0, path: [] }
    let muggers: Mugger[] = []
    const rain = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 }))
    const splashes: { x: number; y: number; life: number }[] = []

    const readColor = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--primary-rgb').trim()
      if (v) rgb = v.split(/\s+/).join(', ')
      paintBg()
    }

    const X = (x: number) => ox + x * cs
    const Y = (y: number) => oy + y * cs

    /* The street never moves: asphalt, curbs, rooftops, parked rides and the overhead tangle of
       wires are painted once per resize. Wires go on their own layer, above the people. */
    function paintBg() {
      if (!cs) return
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bctx.clearRect(0, 0, w, h)
      fctx.clearRect(0, 0, w, h)
      bctx.fillStyle = '#09090d'
      bctx.fillRect(0, 0, w, h)
      let seed = 11
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

      // asphalt with grain and the odd puddle
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if (!walkable(x, y)) continue
          const px = X(x)
          const py = Y(y)
          bctx.fillStyle = '#1b1c24'
          bctx.fillRect(px, py, cs + 0.5, cs + 0.5)
          for (let i = 0; i < 26; i++) {
            bctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.25)'
            bctx.fillRect(px + rnd() * cs, py + rnd() * cs, 1, 1)
          }
          if (rnd() < 0.22) {
            const g = bctx.createRadialGradient(px + cs * 0.5, py + cs * 0.5, 0, px + cs * 0.5, py + cs * 0.5, cs * 0.35)
            g.addColorStop(0, 'rgba(140, 150, 190, 0.16)')
            g.addColorStop(1, 'rgba(140, 150, 190, 0)')
            bctx.fillStyle = g
            bctx.beginPath()
            bctx.ellipse(px + cs * (0.35 + rnd() * 0.3), py + cs * (0.35 + rnd() * 0.3), cs * 0.32, cs * 0.16, rnd() * 3, 0, Math.PI * 2)
            bctx.fill()
          }
        }

      // buildings: one continuous roof per block, a dark parapet along the street edge, then clutter
      bctx.fillStyle = '#2b2a31'
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) if (!walkable(x, y)) bctx.fillRect(X(x), Y(y), cs + 0.5, cs + 0.5)
      const lip = Math.max(2, cs * 0.09)
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if (walkable(x, y)) continue
          const px = X(x)
          const py = Y(y)
          // parapet: lighter top edge, darker inner shadow, only where the roof meets a lane
          const edges: [boolean, number, number, number, number][] = [
            [walkable(x, y - 1) || y === 0, px, py, cs, lip],
            [walkable(x, y + 1) || y === ROWS - 1, px, py + cs - lip, cs, lip],
            [walkable(x - 1, y) || x === 0, px, py, lip, cs],
            [walkable(x + 1, y) || x === COLS - 1, px + cs - lip, py, lip, cs],
          ]
          for (const [on, ex, ey, ew, eh] of edges) {
            if (!on) continue
            bctx.fillStyle = '#3d3c45'
            bctx.fillRect(ex, ey, ew, eh)
          }
          // weathering: soft stains
          for (let i = 0; i < 3; i++) {
            const g = bctx.createRadialGradient(0, 0, 0, 0, 0, 1)
            g.addColorStop(0, 'rgba(0, 0, 0, 0.16)')
            g.addColorStop(1, 'rgba(0, 0, 0, 0)')
            bctx.save()
            bctx.translate(px + cs * (0.2 + rnd() * 0.6), py + cs * (0.2 + rnd() * 0.6))
            bctx.scale(cs * (0.15 + rnd() * 0.25), cs * (0.1 + rnd() * 0.15))
            bctx.fillStyle = g
            bctx.beginPath()
            bctx.arc(0, 0, 1, 0, Math.PI * 2)
            bctx.fill()
            bctx.restore()
          }
          const r = rnd()
          if (r < 0.3) {
            // black water tank, a city rooftop detail
            const tx = px + cs * (0.3 + rnd() * 0.4)
            const ty = py + cs * (0.3 + rnd() * 0.4)
            bctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
            bctx.beginPath()
            bctx.arc(tx + cs * 0.06, ty + cs * 0.06, cs * 0.15, 0, Math.PI * 2)
            bctx.fill()
            const g = bctx.createRadialGradient(tx - cs * 0.05, ty - cs * 0.05, 0, tx, ty, cs * 0.15)
            g.addColorStop(0, '#45454d')
            g.addColorStop(1, '#141418')
            bctx.fillStyle = g
            bctx.beginPath()
            bctx.arc(tx, ty, cs * 0.14, 0, Math.PI * 2)
            bctx.fill()
          } else if (r < 0.45) {
            // stair room with its shadow
            const sx = px + cs * (0.25 + rnd() * 0.25)
            const sy = py + cs * (0.25 + rnd() * 0.25)
            bctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
            bctx.fillRect(sx + cs * 0.06, sy + cs * 0.06, cs * 0.32, cs * 0.28)
            bctx.fillStyle = '#34333b'
            bctx.fillRect(sx, sy, cs * 0.32, cs * 0.28)
          } else if (r < 0.6) {
            // AC units
            bctx.fillStyle = '#4a4a52'
            bctx.fillRect(px + cs * 0.3, py + cs * 0.35, cs * 0.16, cs * 0.1)
            bctx.fillRect(px + cs * 0.52, py + cs * 0.35, cs * 0.16, cs * 0.1)
          }
          // warm light spilling from windows onto the lane below
          for (const [dx, dy] of [
            [0, -1],
            [0, 1],
            [-1, 0],
            [1, 0],
          ]) {
            if (!walkable(x + dx, y + dy) || rnd() > 0.3) continue
            const cx = px + cs * 0.5 + dx * cs * 0.62
            const cy = py + cs * 0.5 + dy * cs * 0.62
            const warm = rnd() < 0.75
            const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.42)
            g.addColorStop(0, warm ? 'rgba(255, 190, 120, 0.16)' : `rgba(${rgb}, 0.14)`)
            g.addColorStop(1, 'rgba(0, 0, 0, 0)')
            bctx.fillStyle = g
            bctx.fillRect(cx - cs * 0.42, cy - cs * 0.42, cs * 0.84, cs * 0.84)
          }
        }

      // curbs where road meets building
      bctx.fillStyle = 'rgba(150, 150, 165, 0.22)'
      const k = Math.max(1.5, cs * 0.07)
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if (!walkable(x, y)) continue
          const px = X(x)
          const py = Y(y)
          if (!walkable(x, y - 1) && y > 0) bctx.fillRect(px, py, cs, k)
          if (!walkable(x, y + 1) && y < ROWS - 1) bctx.fillRect(px, py + cs - k, cs, k)
          if (!walkable(x - 1, y) && x > 0) bctx.fillRect(px, py, k, cs)
          if (!walkable(x + 1, y) && x < COLS - 1) bctx.fillRect(px + cs - k, py, k, cs)
        }

      // faded lane paint on the main roads
      bctx.strokeStyle = 'rgba(230, 220, 190, 0.12)'
      bctx.lineWidth = Math.max(1, cs * 0.035)
      bctx.setLineDash([cs * 0.3, cs * 0.4])
      bctx.beginPath()
      for (const y of [3, 6, 9]) {
        bctx.moveTo(X(0), Y(y + 0.5))
        bctx.lineTo(X(COLS), Y(y + 0.5))
      }
      bctx.stroke()
      bctx.setLineDash([])

      // parked CNGs and rickshaws tucked against the curb (scenery only)
      for (const [x, y, kind, rot] of PARKED) {
        bctx.save()
        bctx.translate(X(x), Y(y))
        bctx.rotate(rot)
        bctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
        bctx.fillRect(-cs * 0.3 + 2, -cs * 0.15 + 2, cs * 0.6, cs * 0.3)
        if (kind === 'cng') {
          bctx.fillStyle = '#2f5d3f'
          bctx.beginPath()
          bctx.roundRect(-cs * 0.3, -cs * 0.15, cs * 0.6, cs * 0.3, cs * 0.1)
          bctx.fill()
          bctx.fillStyle = '#1a2a20'
          bctx.fillRect(-cs * 0.12, -cs * 0.12, cs * 0.3, cs * 0.24)
          bctx.fillStyle = 'rgba(255, 230, 170, 0.6)'
          bctx.fillRect(cs * 0.26, -cs * 0.03, cs * 0.04, cs * 0.06)
        } else {
          // rickshaw: hood, seat and the long frame up to the front wheel
          bctx.strokeStyle = '#6b5d4e'
          bctx.lineWidth = Math.max(1, cs * 0.03)
          bctx.beginPath()
          bctx.moveTo(-cs * 0.05, 0)
          bctx.lineTo(cs * 0.3, 0)
          bctx.stroke()
          bctx.fillStyle = '#7a2f3a'
          bctx.beginPath()
          bctx.ellipse(-cs * 0.12, 0, cs * 0.16, cs * 0.17, 0, Math.PI * 0.5, Math.PI * 1.5)
          bctx.fill()
          bctx.fillStyle = '#c9a24a'
          bctx.fillRect(-cs * 0.13, -cs * 0.12, cs * 0.08, cs * 0.24)
        }
        bctx.restore()
      }

      // overhead wires: a few sagging bundles, each strung across one lane from roof to roof
      fctx.lineCap = 'round'
      for (const [x0, y0, x1, y1] of WIRES) {
        const strands = 2 + Math.floor(rnd() * 2)
        for (let j = 0; j < strands; j++) {
          fctx.strokeStyle = `rgba(0, 0, 0, ${0.45 + rnd() * 0.2})`
          fctx.lineWidth = Math.max(0.6, cs * 0.014)
          const sag = cs * (0.12 + j * 0.06)
          fctx.beginPath()
          fctx.moveTo(X(x0), Y(y0) + j * 1.2)
          fctx.quadraticCurveTo(X((x0 + x1) / 2), Y((y0 + y1) / 2) + sag, X(x1), Y(y1) + j * 1.2)
          fctx.stroke()
        }
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      for (const c of [canvas, bg, dark, fg]) {
        c.width = w * dpr
        c.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cs = Math.min((w - 16) / COLS, (h - 56) / ROWS)
      ox = (w - cs * COLS) / 2
      oy = (h - cs * ROWS) / 2 + 14
      paintBg()
    }

    const reset = () => {
      player.x = START.x
      player.y = START.y
      player.path = []
      player.face = -Math.PI / 2
      player.walk = 0
      target = null
      elapsed = 0
      endTimer = 0
      muggers = MUGGER_STARTS.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5, path: [], mode: 'patrol', sus: 0, lost: 0, repath: 0, ember: Math.random() * 6, face: Math.random() * Math.PI * 2, walk: 0, look: Math.random() }))
      wasSpotted = false
      setSpotted(false)
    }
    resetRef.current = reset

    const finish = (r: Result) => {
      if (phaseRef.current === 'playing') {
        phaseRef.current = 'over'
        setPhase('over')
        setResult(r)
        const tt = Math.round(elapsed * 10) / 10
        setTime(tt)
        if (r === 'home' && (!bestT || tt < bestT)) {
          bestT = tt
          setBest(tt)
          try {
            localStorage.setItem(BEST_KEY, String(tt))
          } catch {}
        }
      } else endTimer = 1.4
    }

    const step = (dt: number) => {
      const playing = phaseRef.current === 'playing'
      if (playing) elapsed += dt

      // You: keys, or walk toward the finger / pointer. The demo walks the shortest way home.
      let mx = 0
      let my = 0
      if (playing) {
        const k = keys.current
        mx = (k.right ? 1 : 0) - (k.left ? 1 : 0)
        my = (k.down ? 1 : 0) - (k.up ? 1 : 0)
        if (!mx && !my && target) {
          const dx = target.x - player.x
          const dy = target.y - player.y
          const d = Math.hypot(dx, dy)
          if (d > 0.15) {
            mx = dx / d
            my = dy / d
          }
        }
      } else if (endTimer <= 0) {
        if (!player.path.length) player.path = pathTo(player, HOME)
        const nx = player.path[0]
        if (nx) {
          const dx = nx.x - player.x
          const dy = nx.y - player.y
          const d = Math.hypot(dx, dy)
          if (d < 0.08) player.path.shift()
          else {
            mx = dx / d
            my = dy / d
          }
        }
      }
      const ml = Math.hypot(mx, my)
      if (ml > 0) {
        const s = ((playing ? SPEED : SPEED * 0.85) * dt) / ml
        const bx = player.x
        const by = player.y
        move(player, mx * s, my * s, PLAYER_R)
        player.walk += Math.hypot(player.x - bx, player.y - by)
        player.face = turn(player.face, Math.atan2(my, mx), dt * 14)
      }

      // How visible you are: lamps and lightning make you easy to see.
      let lit = 0
      for (const l of LAMPS) lit = Math.max(lit, 1 - Math.hypot(l.x - player.x, l.y - player.y) / 2.2)
      lit = Math.max(lit, flash)
      const seeR = 2.3 + lit * 2.4

      let anyChase = false
      for (const m of muggers) {
        const d = Math.hypot(m.x - player.x, m.y - player.y)
        const seen = d < seeR && sight(m, player)
        if (m.mode === 'patrol') {
          m.sus = Math.max(0, Math.min(1.2, m.sus + (seen ? dt * (1.6 + lit * 2.5) : -dt * 0.8)))
          if (m.sus >= 1) {
            m.mode = 'chase'
            m.lost = 0
            m.repath = 0
          }
        } else {
          m.lost = seen ? 0 : m.lost + dt
          if (m.lost > 2.4) {
            m.mode = 'patrol'
            m.sus = 0.4
            m.path = []
          }
        }
        if (m.mode === 'chase') anyChase = true

        m.repath -= dt
        if (m.mode === 'chase' && m.repath <= 0) {
          m.path = pathTo(m, player)
          m.repath = 0.3
        } else if (m.mode === 'patrol' && !m.path.length) m.path = pathTo(m, randomLane())

        const nx = m.mode === 'chase' && d < 1.1 && seen ? player : m.path[0]
        if (nx) {
          const dx = nx.x - m.x
          const dy = nx.y - m.y
          const dd = Math.hypot(dx, dy)
          if (dd < 0.08 && nx !== player) m.path.shift()
          else if (dd > 0) {
            const s = ((m.mode === 'chase' ? CHASE + Math.min(elapsed, 60) * 0.006 : PATROL) * dt) / dd
            const bx = m.x
            const by = m.y
            move(m, dx * s, dy * s, MUGGER_R * 0.9)
            m.walk += Math.hypot(m.x - bx, m.y - by)
            m.face = turn(m.face, Math.atan2(dy, dx), dt * (m.mode === 'chase' ? 12 : 6))
          }
        }
        if (endTimer <= 0 && d < PLAYER_R + MUGGER_R) finish('snatched')
      }
      if (playing && anyChase !== wasSpotted) {
        wasSpotted = anyChase
        setSpotted(anyChase)
      }

      if (endTimer <= 0 && Math.hypot(player.x - HOME.x, player.y - HOME.y) < 0.45) finish('home')
      if (endTimer > 0) {
        endTimer -= dt
        if (endTimer <= 0) reset()
      }

      // weather
      nextFlash -= dt
      if (nextFlash <= 0) {
        flash = 1
        nextFlash = 9 + Math.random() * 8
      }
      flash = Math.max(0, flash - dt * 3.2)
      for (const r of rain) {
        r.y += dt * 1.4 * r.s
        r.x -= dt * 0.18 * r.s
        if (r.y > 1) {
          r.y -= 1
          r.x = Math.random() * 1.1
          if (Math.random() < 0.25) splashes.push({ x: r.x * w, y: Math.random() * h, life: 1 })
        }
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        splashes[i].life -= dt * 3
        if (splashes[i].life <= 0) splashes.splice(i, 1)
      }
    }

    const glow = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, color)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(bg, 0, 0, w, h)

      // warm sodium pools under the lamps
      ctx.globalCompositeOperation = 'lighter'
      for (const l of LAMPS) {
        const f = 0.85 + 0.15 * Math.sin(t * 9 + l.flicker * 40) * (l.flicker > 0.8 ? 1 : 0)
        glow(ctx, X(l.x), Y(l.y), cs * 2.1, `rgba(255, 180, 100, ${0.22 * f})`)
      }
      glow(ctx, X(HOME.x), Y(HOME.y), cs * 1.6 * (1 + 0.08 * Math.sin(t * 2)), `rgba(${rgb}, 0.35)`)
      ctx.globalCompositeOperation = 'source-over'

      // home: a lit gate in the corner, with its doormat of light
      const hx0 = X(HOME.x)
      const hy0 = Y(HOME.y)
      ctx.fillStyle = '#2a2833'
      ctx.fillRect(hx0 - cs * 0.42, hy0 - cs * 0.5, cs * 0.84, cs * 0.16)
      ctx.fillStyle = `rgba(${rgb}, 0.95)`
      ctx.shadowColor = `rgba(${rgb}, 1)`
      ctx.shadowBlur = cs * 0.5
      ctx.fillRect(hx0 - cs * 0.26, hy0 - cs * 0.47, cs * 0.52, cs * 0.1)
      ctx.shadowBlur = 0
      ctx.fillStyle = `rgba(${rgb}, 0.22)`
      ctx.beginPath()
      ctx.moveTo(hx0 - cs * 0.26, hy0 - cs * 0.37)
      ctx.lineTo(hx0 + cs * 0.26, hy0 - cs * 0.37)
      ctx.lineTo(hx0 + cs * 0.42, hy0 + cs * 0.2)
      ctx.lineTo(hx0 - cs * 0.42, hy0 + cs * 0.2)
      ctx.closePath()
      ctx.fill()

      // snatchers (hidden by the dark unless something lights them)
      // Each one shows only as far as something lights him: a lamp, your phone, or lightning.
      for (const m of muggers) {
        let vis = flash
        for (const l of LAMPS) vis = Math.max(vis, 1.2 - Math.hypot(l.x - m.x, l.y - m.y) / 1.8)
        vis = Math.max(vis, 1.3 - Math.hypot(player.x - m.x, player.y - m.y) / 1.9)
        vis = Math.min(1, Math.max(0, vis))
        if (vis <= 0.02) continue
        ctx.globalAlpha = vis
        drawPerson(ctx, X(m.x), Y(m.y), m.face, m.walk, cs * 0.66, m.look > 0.5 ? HOODIE : JACKET, phaseRef.current !== 'over')
        ctx.globalAlpha = 1
      }

      ctx.drawImage(fg, 0, 0, w, h)

      // the dark: everything outside lamps, your phone and the door fades out
      dctx.globalCompositeOperation = 'source-over'
      dctx.clearRect(0, 0, w, h)
      dctx.fillStyle = `rgba(3, 3, 8, ${0.6 * (1 - flash * 0.85)})`
      dctx.fillRect(0, 0, w, h)
      dctx.globalCompositeOperation = 'destination-out'
      for (const l of LAMPS) glow(dctx, X(l.x), Y(l.y), cs * 2, 'rgba(0,0,0,0.95)')
      glow(dctx, X(player.x), Y(player.y), cs * 1.7, 'rgba(0,0,0,1)')
      glow(dctx, X(HOME.x), Y(HOME.y), cs * 1.5, 'rgba(0,0,0,0.9)')
      ctx.drawImage(dark, 0, 0, w, h)

      // lamp heads on their poles
      for (const l of LAMPS) {
        const lx = X(l.x) - cs * 0.36
        const ly = Y(l.y) - cs * 0.36
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.9)'
        ctx.lineWidth = Math.max(1, cs * 0.05)
        ctx.beginPath()
        ctx.moveTo(lx - cs * 0.12, ly - cs * 0.12)
        ctx.lineTo(lx + cs * 0.2, ly + cs * 0.2)
        ctx.stroke()
        glow(ctx, lx + cs * 0.2, ly + cs * 0.2, cs * 0.35, 'rgba(255, 200, 130, 0.55)')
        ctx.fillStyle = '#ffe2b0'
        ctx.beginPath()
        ctx.arc(lx + cs * 0.2, ly + cs * 0.2, Math.max(1.5, cs * 0.06), 0, Math.PI * 2)
        ctx.fill()
      }

      // cigarette embers give them away in the dark
      for (const m of muggers) {
        m.ember += 0.016
        const e = 0.5 + 0.5 * Math.max(0, Math.sin(m.ember * 1.7))
        const ex = X(m.x) + Math.cos(m.face) * cs * 0.16 - Math.sin(m.face) * cs * 0.08
        const ey = Y(m.y) + Math.sin(m.face) * cs * 0.16 + Math.cos(m.face) * cs * 0.08
        glow(ctx, ex, ey, cs * 0.26, `rgba(255, 110, 40, ${0.35 * e})`)
        ctx.fillStyle = `rgba(255, 170, 90, ${0.55 + 0.45 * e})`
        ctx.beginPath()
        ctx.arc(ex, ey, Math.max(1, cs * 0.03), 0, Math.PI * 2)
        ctx.fill()
        if (m.mode === 'chase' || m.sus > 0.25) {
          ctx.font = `700 ${Math.max(11, cs * 0.55)}px ui-monospace, monospace`
          ctx.textAlign = 'center'
          ctx.fillStyle = m.mode === 'chase' ? 'rgba(255, 90, 90, 1)' : `rgba(255, 220, 150, ${Math.min(1, m.sus)})`
          ctx.fillText(m.mode === 'chase' ? '!' : '?', X(m.x), Y(m.y) - cs * 0.45)
        }
      }

      // you, with your phone lighting the way
      const px = X(player.x)
      const py = Y(player.y)
      const fx = Math.cos(player.face)
      const fy = Math.sin(player.face)
      // the phone screen throws a soft cone ahead of you
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const cone = ctx.createRadialGradient(px + fx * cs * 0.2, py + fy * cs * 0.2, 0, px + fx * cs * 0.2, py + fy * cs * 0.2, cs * 1.1)
      cone.addColorStop(0, `rgba(${rgb}, 0.28)`)
      cone.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = cone
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.arc(px, py, cs * 1.1, player.face - 0.55, player.face + 0.55)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      drawPerson(ctx, px, py, player.face, player.walk, cs * 0.62, YOU, phaseRef.current !== 'over')
      // the phone in your right hand
      const hx = px + fx * cs * 0.2 - fy * cs * 0.12
      const hy = py + fy * cs * 0.2 + fx * cs * 0.12
      glow(ctx, hx, hy, cs * 0.22, `rgba(${rgb}, 0.6)`)
      ctx.save()
      ctx.translate(hx, hy)
      ctx.rotate(player.face)
      ctx.fillStyle = `rgba(${rgb}, 1)`
      ctx.fillRect(-cs * 0.05, -cs * 0.035, cs * 0.1, cs * 0.07)
      ctx.restore()
      // a thin ring so you never lose yourself in the dark
      ctx.strokeStyle = `rgba(${rgb}, ${phaseRef.current === 'playing' ? 0.5 : 0.25})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(px, py, cs * 0.46, 0, Math.PI * 2)
      ctx.stroke()

      // rain on top of everything
      ctx.strokeStyle = 'rgba(200, 210, 255, 0.16)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (const r of rain) {
        const x = r.x * w
        const y = r.y * h
        ctx.moveTo(x, y)
        ctx.lineTo(x - 2.5 * r.s, y + 9 * r.s)
      }
      ctx.stroke()
      ctx.strokeStyle = 'rgba(200, 210, 255, 0.2)'
      for (const s of splashes) {
        ctx.globalAlpha = s.life
        ctx.beginPath()
        ctx.ellipse(s.x, s.y, 4 * (1 - s.life) + 1, 1.5 * (1 - s.life) + 0.5, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      if (flash > 0) {
        ctx.fillStyle = `rgba(220, 225, 255, ${flash * 0.12})`
        ctx.fillRect(0, 0, w, h)
      }
    }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (!visible) {
        last = 0
        return
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      t += dt
      if (phaseRef.current !== 'over') step(dt)
      draw()
      if (timeRef.current && phaseRef.current === 'playing') timeRef.current.textContent = elapsed.toFixed(1)
    }

    const toWorld = (e: PointerEvent): Vec => {
      const rect = canvas.getBoundingClientRect()
      return { x: (e.clientX - rect.left - ox) / cs, y: (e.clientY - rect.top - oy) / cs }
    }
    const onDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return
      target = toWorld(e)
      canvas.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return
      if (e.pointerType === 'mouse' || e.buttons) target = toWorld(e)
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') target = null
    }
    const onLeave = () => {
      target = null
    }
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return
      const down = e.type === 'keydown'
      const k = e.key.toLowerCase()
      const ks = keys.current
      if (k === 'arrowup' || k === 'w') ks.up = down
      else if (k === 'arrowdown' || k === 's') ks.down = down
      else if (k === 'arrowleft' || k === 'a') ks.left = down
      else if (k === 'arrowright' || k === 'd') ks.right = down
      else if (k === 'escape' && down) {
        phaseRef.current = 'attract'
        setPhase('attract')
        reset()
        return
      } else return
      e.preventDefault()
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible && phaseRef.current === 'playing') {
        phaseRef.current = 'attract'
        setPhase('attract')
        reset()
      }
    })

    resize()
    reset()
    readColor()
    draw()
    io.observe(canvas)
    if (!reduce) frame = requestAnimationFrame(loop)
    else visible = true
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    window.addEventListener('resize', resize)
    window.addEventListener('portfolio:theme', readColor)
    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      window.removeEventListener('resize', resize)
      window.removeEventListener('portfolio:theme', readColor)
    }
  }, [])

  const playing = phase === 'playing'

  return (
    <div className="relative size-full overflow-hidden bg-[#08070d]">
      <canvas
        ref={ref}
        data-swarm-ignore
        tabIndex={playing ? 0 : -1}
        aria-label="Get home game. Move with the pointer, touch, WASD or the arrow keys. Reach the glowing door without being caught."
        role="img"
        className={cn('absolute inset-0 size-full outline-none', playing ? 'cursor-crosshair touch-none' : 'touch-pan-y')}
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_80px_rgb(0_0_0/0.75)]" />

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-3 flex items-start justify-between px-5 font-mono">
        <div className="flex flex-col">
          <span className="text-[10px] text-muted-foreground">{playing || phase === 'over' ? 'time' : 'demo'}</span>
          <span className="text-lg font-bold tabular-nums sm:text-xl">
            <span ref={timeRef}>0.0</span>s
          </span>
        </div>
        <span
          className={cn(
            'mt-1 rounded-full border px-2.5 py-1 text-[10px] transition-colors duration-200',
            playing && spotted ? 'border-red-400/50 bg-red-500/15 text-red-300' : 'border-white/10 bg-black/40 text-foreground/70',
          )}
        >
          {playing && spotted ? 'spotted, run' : 'phone: safe'}
        </span>
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-muted-foreground">best</span>
          <span className="text-lg font-bold tabular-nums text-primary text-glow sm:text-xl">{best ? `${best.toFixed(1)}s` : '--'}</span>
        </div>
      </div>

      {!playing && (
        <div className="absolute inset-0 grid place-items-center bg-background/40 backdrop-blur-[2px]">
          <div className="flex max-w-[30ch] flex-col items-center px-4 text-center">
            {phase === 'over' ? (
              <>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {result === 'home' ? `home in ${time.toFixed(1)}s` : `caught after ${time.toFixed(1)}s`}
                </p>
                <p className="mt-1 font-display text-3xl font-bold sm:text-4xl">
                  {result === 'home' ? (
                    <>
                      Home <span className="text-primary text-glow">safe</span>
                    </>
                  ) : (
                    'Phone snatched'
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-bold sm:text-3xl">Get home</p>
                <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  Reach the glowing door. Stay out of sight: lamps help you see, and help them see you.
                </p>
              </>
            )}
            <button
              type="button"
              onClick={start}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_28px_-6px_var(--primary)] transition-[filter,scale] duration-200 hover:brightness-105 active:scale-[0.97]"
            >
              {phase === 'over' ? <RotateCcw className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              {phase === 'over' ? 'Try again' : 'Play'}
            </button>
          </div>
        </div>
      )}

      {playing && (
        <p className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5 text-center font-mono text-[10px] text-muted-foreground">
          <Home className="size-3 text-primary" aria-hidden="true" />
          top right / esc to quit
        </p>
      )}
    </div>
  )
}
