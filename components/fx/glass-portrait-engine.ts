import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/*
 * Glass portrait: the hero photo printed on thick smoked-glass shards.
 * Adapted from the "Designed in glass" brief for a portrait card instead of a full page:
 * one nav slab plus five cells cut in a portrait pattern (the face sits whole in the top cell),
 * cuts that slowly breathe and part around the pointer, a whole-card tilt toward the pointer,
 * hover lift and tip, a theme-coloured glow under the cursor, and a shatter / fly-back.
 * World units equal CSS pixels at z = 0.
 */

export type Phase = 'idle' | 'entering' | 'assembled' | 'shattering' | 'shattered' | 'returning'

export type GlassPortraitInit = {
  host: HTMLElement
  canvas: HTMLCanvasElement
  slot: HTMLElement
  image: HTMLImageElement
  /** object-position as fractions, e.g. [0.5, 0.3]. */
  objectPosition: [number, number]
  text: { name: string; alias: string; chip: string; footLeft: string; footRight: string }
  fonts: { sans: string; mono: string }
  onPhase: (p: Phase) => void
  onReady: () => void
}

export type GlassPortraitEngine = {
  shatter: () => void
  restore: () => void
  setTheme: () => void
  destroy: () => void
}

type Pt = [number, number]

// Cut pattern in panel coordinates (u right, v down). Left/right edge points slide along their edge.
const EDGE: Record<string, { u: 0 | 1; v: number }> = {
  lAB: { u: 0, v: 0.5 },
  lBC: { u: 0, v: 0.66 },
  lCE: { u: 0, v: 0.86 },
  rAD: { u: 1, v: 0.46 },
  rDE: { u: 1, v: 0.86 },
}
const JUNC: Record<string, Pt> = { J0: [0.7, 0.52], J1: [0.56, 0.67], J2: [0.45, 0.83] }
const CORNER: Record<string, Pt> = { TL: [0, 0], TR: [1, 0], BR: [1, 1], BL: [0, 1] }
const CELLS = [
  ['TL', 'lAB', 'J0', 'rAD', 'TR'],
  ['lAB', 'lBC', 'J1', 'J0'],
  ['lBC', 'lCE', 'J2', 'J1'],
  ['J0', 'J1', 'J2', 'rDE', 'rAD'],
  ['lCE', 'BL', 'BR', 'rDE', 'J2'],
]

const FLIGHT = 0.72
const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const easeOutBack = (x: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
}
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

function signedArea(p: Pt[]) {
  let a = 0
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length]
    a += p[i][0] * q[1] - q[0] * p[i][1]
  }
  return a / 2
}

/** Offsets every edge inward by d and re-intersects neighbouring edges. */
function inset(p: Pt[], d: number): Pt[] {
  const n = p.length
  const s = signedArea(p) > 0 ? 1 : -1
  const lines = p.map((a, i) => {
    const b = p[(i + 1) % n]
    let dx = b[0] - a[0]
    let dy = b[1] - a[1]
    const L = Math.hypot(dx, dy) || 1
    dx /= L
    dy /= L
    return { px: a[0] - dy * s * d, py: a[1] + dx * s * d, dx, dy }
  })
  return p.map((_, i) => {
    const l1 = lines[(i - 1 + n) % n]
    const l2 = lines[i]
    const den = l1.dx * l2.dy - l1.dy * l2.dx
    if (Math.abs(den) < 1e-6) return [l2.px, l2.py] as Pt
    const t = ((l2.px - l1.px) * l2.dy - (l2.py - l1.py) * l2.dx) / den
    return [l1.px + l1.dx * t, l1.py + l1.dy * t] as Pt
  })
}

function roundedShape(p: Pt[], r: number) {
  const shape = new THREE.Shape()
  const n = p.length
  for (let i = 0; i < n; i++) {
    const v = p[i]
    const a = p[(i - 1 + n) % n]
    const b = p[(i + 1) % n]
    const la = Math.hypot(a[0] - v[0], a[1] - v[1]) || 1
    const lb = Math.hypot(b[0] - v[0], b[1] - v[1]) || 1
    const t = Math.min(r, la * 0.42, lb * 0.42)
    const x1 = v[0] + ((a[0] - v[0]) / la) * t
    const y1 = v[1] + ((a[1] - v[1]) / la) * t
    const x2 = v[0] + ((b[0] - v[0]) / lb) * t
    const y2 = v[1] + ((b[1] - v[1]) / lb) * t
    if (i === 0) shape.moveTo(x1, y1)
    else shape.lineTo(x1, y1)
    shape.quadraticCurveTo(v[0], v[1], x2, y2)
  }
  shape.closePath()
  return shape
}

function readPrimary(): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--primary-rgb').trim()
  const parts = raw.split(/[\s,]+/).map(Number)
  return parts.length >= 3 && parts.every((x) => Number.isFinite(x)) ? [parts[0], parts[1], parts[2]] : [200, 245, 66]
}

type Piece = {
  nav: boolean
  mesh: THREE.Mesh
  cap: THREE.MeshPhysicalMaterial
  side: THREE.MeshPhysicalMaterial
  cx: number
  cy: number
  hw: number
  hh: number
  lift: number
  vl: number
  tx: number
  vtx: number
  ty: number
  vty: number
  hover: number
  fl: { vel: THREE.Vector3; axis: THREE.Vector3; spin: number; delay: number }
}

export function createGlassPortrait(o: GlassPortraitInit): GlassPortraitEngine {
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envRT = pmrem.fromScene(room, 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.42
  const key = new THREE.DirectionalLight(0xe8efff, 1.5)
  key.position.set(-700, 900, 1100)
  scene.add(key)

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 20000)
  const group = new THREE.Group()
  scene.add(group)

  // The printed page: one canvas of the whole card, mapped onto every cap by its page position.
  const page = document.createElement('canvas')
  const ctx = page.getContext('2d') as CanvasRenderingContext2D
  const tex = new THREE.CanvasTexture(page)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  tex.repeat.set(1, 1)
  tex.offset.set(0.5, 0.5)

  const glow = {
    uPtr: { value: new THREE.Vector3() },
    uGlow: { value: 0 },
    uGlowCol: { value: new THREE.Color() },
    uGlowR: { value: 200 },
  }
  const patch = (m: THREE.MeshPhysicalMaterial) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, glow)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlassW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGlassW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vGlassW;\nuniform vec3 uPtr;\nuniform float uGlow;\nuniform vec3 uGlowCol;\nuniform float uGlowR;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n{ float gd = distance(vGlassW.xy, uPtr.xy) / uGlowR; totalEmissiveRadiance += uGlowCol * (0.2 * uGlow) * exp(-1.6 * gd * gd); }',
        )
    }
    m.customProgramCacheKey = () => 'portfolio-glass'
    return m
  }
  const glassBase = {
    roughness: 0.36,
    metalness: 0,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
    specularIntensity: 0.7,
    iridescence: 0.55,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [250, 650] as [number, number],
    envMapIntensity: 1,
    transparent: true,
  }
  const makeCap = () =>
    patch(
      new THREE.MeshPhysicalMaterial({
        ...glassBase,
        color: 0x9a9aa2,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.64,
      }),
    )
  const makeSide = () => patch(new THREE.MeshPhysicalMaterial({ ...glassBase, color: 0x17171b }))

  // Layout, in world px with the card centred on the group origin.
  let W = 1
  let H = 1
  let bw = 1
  let bh = 1
  let k = 1
  let navH = 46
  let gap = 10

  const pieces: Piece[] = []
  for (let i = 0; i < 1 + CELLS.length; i++) {
    const cap = makeCap()
    const side = makeSide()
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), [cap, side])
    group.add(mesh)
    pieces.push({
      nav: i === 0,
      mesh,
      cap,
      side,
      cx: 0,
      cy: 0,
      hw: 1,
      hh: 1,
      lift: 0,
      vl: 0,
      tx: 0,
      vtx: 0,
      ty: 0,
      vty: 0,
      hover: 0,
      fl: { vel: new THREE.Vector3(), axis: new THREE.Vector3(0, 0, 1), spin: 0, delay: 0 },
    })
  }

  let primary = readPrimary()
  glow.uGlowCol.value.setRGB(primary[0] / 255, primary[1] / 255, primary[2] / 255, THREE.SRGBColorSpace)

  function drawPage() {
    const dpr = clamp(window.devicePixelRatio || 1, 1.5, 2)
    const pw = Math.round(bw * dpr)
    const ph0 = Math.round(bh * dpr)
    // WebGL2 gives a texture fixed-size storage on first upload. When the card changes size (a
    // window going from wide to narrow, a phone turning), the new drawing must not land in the old
    // storage: it would sit in one corner over the previous one and show the name bar and chip
    // twice. Dropping the GPU copy makes three.js allocate fresh storage at the new size.
    if (pw !== page.width || ph0 !== page.height) tex.dispose()
    page.width = pw
    page.height = ph0
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const [pr, pg, pb] = primary
    ctx.fillStyle = '#0b0b0e'
    ctx.fillRect(0, 0, bw, bh)

    // Nav slab
    ctx.fillStyle = '#141418'
    ctx.fillRect(0, 0, bw, navH)
    const mark = 18 * k
    const my = navH / 2 - mark / 2
    ctx.fillStyle = `rgb(${pr} ${pg} ${pb})`
    ctx.beginPath()
    ctx.roundRect(16 * k, my, mark, mark, 4 * k)
    ctx.fill()
    ctx.fillStyle = '#0b0b0e'
    ctx.font = `600 ${10.5 * k}px ${o.fonts.sans}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('X', 16 * k + mark / 2, navH / 2 + 0.5 * k)
    ctx.textAlign = 'left'
    ctx.font = `500 ${12.5 * k}px ${o.fonts.mono}`
    ctx.fillStyle = 'rgb(255 255 255 / 0.92)'
    ctx.fillText(o.text.name, 16 * k + mark + 10 * k, navH / 2 + 0.5 * k)
    ctx.textAlign = 'right'
    ctx.font = `400 ${11.5 * k}px ${o.fonts.mono}`
    ctx.fillStyle = 'rgb(255 255 255 / 0.5)'
    ctx.fillText(o.text.alias, bw - 16 * k, navH / 2 + 0.5 * k)

    // Photo, cover-fit with the configured object-position
    const top = navH
    const ph = bh - navH
    const img = o.image
    const ir = img.naturalWidth / img.naturalHeight
    const rr = bw / ph
    let sw = img.naturalWidth
    let shh = img.naturalHeight
    let sx = 0
    let sy = 0
    if (ir > rr) {
      sw = shh * rr
      sx = (img.naturalWidth - sw) * o.objectPosition[0]
    } else {
      shh = sw / rr
      sy = (img.naturalHeight - shh) * o.objectPosition[1]
    }
    ctx.drawImage(img, sx, sy, sw, shh, 0, top, bw, ph)

    const fade = ctx.createLinearGradient(0, bh, 0, bh - ph * 0.3)
    fade.addColorStop(0, 'rgb(5 5 7 / 0.55)')
    fade.addColorStop(1, 'rgb(5 5 7 / 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, top, bw, ph)
    const tint = ctx.createRadialGradient(bw * 0.85, top, 0, bw * 0.85, top, bw * 0.75)
    tint.addColorStop(0, `rgb(${pr} ${pg} ${pb} / 0.16)`)
    tint.addColorStop(1, `rgb(${pr} ${pg} ${pb} / 0)`)
    ctx.fillStyle = tint
    ctx.fillRect(0, top, bw, ph)

    // Location chip
    ctx.font = `500 ${10.5 * k}px ${o.fonts.mono}`
    ctx.textAlign = 'left'
    const cw = ctx.measureText(o.text.chip).width + 30 * k
    const cx = 18 * k
    const cy = top + 20 * k
    ctx.fillStyle = 'rgb(0 0 0 / 0.5)'
    ctx.strokeStyle = 'rgb(255 255 255 / 0.12)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(cx, cy, cw, 22 * k, 6 * k)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = `rgb(${pr} ${pg} ${pb})`
    ctx.shadowColor = `rgb(${pr} ${pg} ${pb})`
    ctx.shadowBlur = 6 * k
    ctx.beginPath()
    ctx.arc(cx + 11 * k, cy + 11 * k, 3 * k, 0, TAU)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgb(255 255 255 / 0.85)'
    ctx.fillText(o.text.chip, cx + 20 * k, cy + 11.5 * k)

    // Footer lines
    ctx.font = `400 ${10.5 * k}px ${o.fonts.mono}`
    ctx.fillStyle = 'rgb(255 255 255 / 0.5)'
    if (o.text.footLeft) ctx.fillText(o.text.footLeft, 18 * k, bh - 20 * k)
    ctx.textAlign = 'right'
    ctx.fillStyle = `rgb(${pr} ${pg} ${pb} / 0.85)`
    ctx.fillText(o.text.footRight, bw - 18 * k, bh - 20 * k)

    tex.repeat.set(1 / bw, 1 / bh)
    tex.offset.set(0.5, 0.5)
    tex.needsUpdate = true
  }

  // Live cut points, in panel coordinates.
  const ptrPanel = { u: 0, v: 0, on: false }
  function livePoints(t: number): Record<string, Pt> {
    const pts: Record<string, Pt> = { ...CORNER }
    const push = (name: string, u: number, v: number, edge: boolean): Pt => {
      if (!ptrPanel.on) return [u, v]
      const dx = u - ptrPanel.u
      const dy = v - ptrPanel.v
      const d = Math.hypot(dx, dy)
      if (d > 0.6 || d < 1e-4) return [u, v]
      const amt = (edge ? 0.035 : 0.05) * (1 - d / 0.6)
      return [edge ? u : u + (dx / d) * amt, v + (dy / d) * amt]
    }
    for (const name in EDGE) {
      const e = EDGE[name]
      const h = hash(name)
      const v = e.v + 0.025 * Math.sin((t * TAU) / (10 + 10 * h) + h * TAU)
      pts[name] = push(name, e.u, v, true)
    }
    for (const name in JUNC) {
      const [u0, v0] = JUNC[name]
      const h = hash(name)
      const h2 = hash(name + 'y')
      const u = u0 + 0.04 * Math.sin((t * TAU) / (11 + 9 * h) + h * TAU)
      const v = v0 + 0.025 * Math.sin((t * TAU) / (12 + 8 * h2) + h2 * TAU)
      pts[name] = push(name, u, v, false)
    }
    return pts
  }

  function setGeometry(pc: Piece, contour: Pt[]) {
    const radius = 14 * k
    const depth = 10 * k
    const bevel = 2.2 * k
    const ins = inset(contour, gap / 2 + bevel)
    let cx = 0
    let cy = 0
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const [x, y] of ins) {
      cx += x
      cy += y
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    cx /= ins.length
    cy /= ins.length
    const geo = new THREE.ExtrudeGeometry(roundedShape(ins, radius), {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 5,
    })
    geo.translate(-cx, -cy, -depth / 2)
    pc.mesh.geometry.dispose()
    pc.mesh.geometry = geo
    pc.cx = cx
    pc.cy = cy
    pc.hw = Math.max(1, (maxX - minX) / 2)
    pc.hh = Math.max(1, (maxY - minY) / 2)
  }

  function rebuild(t: number) {
    const left = -bw / 2
    const panelTop = bh / 2 - navH
    const ph = bh - navH
    setGeometry(pieces[0], [
      [left, bh / 2],
      [left, panelTop],
      [bw / 2, panelTop],
      [bw / 2, bh / 2],
    ])
    const pts = livePoints(t)
    CELLS.forEach((cell, i) => {
      const contour = cell.map((n) => [left + pts[n][0] * bw, panelTop - pts[n][1] * ph] as Pt)
      setGeometry(pieces[i + 1], contour)
    })
  }

  let hostRect = o.host.getBoundingClientRect()
  let slotRect = o.slot.getBoundingClientRect()
  function layout() {
    hostRect = o.host.getBoundingClientRect()
    slotRect = o.slot.getBoundingClientRect()
    W = Math.max(1, hostRect.width)
    H = Math.max(1, hostRect.height)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.fov = 30
    camera.position.set(0, 0, H / 2 / Math.tan((15 * Math.PI) / 180))
    camera.updateProjectionMatrix()
    const nbw = Math.max(1, slotRect.width)
    const nbh = Math.max(1, slotRect.height)
    const changed = Math.abs(nbw - bw) > 0.5 || Math.abs(nbh - bh) > 0.5
    bw = nbw
    bh = nbh
    k = bw / 448
    navH = 46 * k
    gap = 9 * k
    glow.uGlowR.value = 0.42 * bw
    if (changed) {
      drawPage()
      rebuild(time)
    }
  }

  // Pointer
  const ptr = { x: 0, y: 0, has: false }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    ptr.x = e.clientX
    ptr.y = e.clientY
    ptr.has = true
  }
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) ptr.has = false
  }
  const onBlur = () => {
    ptr.has = false
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerout', onOut)
  window.addEventListener('blur', onBlur)

  // Phases and flights
  let phase: Phase = 'idle'
  let flightT0 = 0
  const setPhase = (p: Phase) => {
    if (p === phase) return
    phase = p
    o.onPhase(p)
  }
  function planFlights() {
    pieces.forEach((pc, i) => {
      const len = Math.hypot(pc.cx, pc.cy)
      let dx = len > 1 ? pc.cx / len : Math.random() - 0.5
      let dy = len > 1 ? pc.cy / len : Math.random() - 0.5
      const dl = Math.hypot(dx, dy) || 1
      dx /= dl
      dy /= dl
      const sp = (300 + Math.random() * 260) * k
      pc.fl.vel.set(
        dx * sp + (Math.random() - 0.5) * 120 * k,
        dy * sp * 0.6 - (80 + Math.random() * 160) * k,
        (420 + Math.random() * 380) * k,
      )
      pc.fl.axis.set(Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 0.6).normalize()
      pc.fl.spin = (2 + Math.random() * 1.6) * (Math.random() < 0.5 ? -1 : 1)
      pc.fl.delay = i * 0.03 + Math.random() * 0.02
    })
  }

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const tipQ = new THREE.Quaternion()
  const flyQ = new THREE.Quaternion()
  const euler = new THREE.Euler()
  const G = -1100

  let tiltX = THREE.MathUtils.degToRad(0.8)
  let tiltY = THREE.MathUtils.degToRad(-1.2)
  let time = 0
  let rebuildAcc = 1
  let raf = 0
  let last = 0
  let inView = true
  let readySent = false
  let disposed = false

  function update(dt: number, now: number) {
    time += dt
    hostRect = o.host.getBoundingClientRect()
    slotRect = o.slot.getBoundingClientRect()
    const hcx = hostRect.left + W / 2
    const hcy = hostRect.top + H / 2
    group.position.set(slotRect.left + slotRect.width / 2 - hcx, hcy - (slotRect.top + slotRect.height / 2), 0)

    // Whole-card tilt, as if pressed at the pointer
    let ryT = THREE.MathUtils.degToRad(-1.2)
    let rxT = THREE.MathUtils.degToRad(0.8)
    const scx = slotRect.left + slotRect.width / 2
    const scy = slotRect.top + slotRect.height / 2
    if (ptr.has) {
      const nx = clamp((ptr.x - scx) / (window.innerWidth / 2), -1, 1)
      const ny = clamp((ptr.y - scy) / (window.innerHeight / 2), -1, 1)
      ryT = THREE.MathUtils.degToRad(nx * 7 - 1.2)
      rxT = THREE.MathUtils.degToRad(ny * 5.5 + 0.8)
    }
    const a = 1 - Math.exp(-dt / 0.3)
    tiltX += (rxT - tiltX) * a
    tiltY += (ryT - tiltY) * a
    group.rotation.set(tiltX, tiltY, 0)

    // Pointer in panel space (for the cut push) and world space (for the glow)
    const panelTopPx = slotRect.top + navH
    ptrPanel.on = ptr.has && phase === 'assembled'
    if (ptrPanel.on) {
      ptrPanel.u = (ptr.x - slotRect.left) / slotRect.width
      ptrPanel.v = (ptr.y - panelTopPx) / (slotRect.height - navH)
      if (ptrPanel.u < -0.3 || ptrPanel.u > 1.3 || ptrPanel.v < -0.3 || ptrPanel.v > 1.3) ptrPanel.on = false
    }
    glow.uPtr.value.set(ptr.x - hcx, hcy - ptr.y, 0)
    const nearCard =
      ptr.has &&
      phase === 'assembled' &&
      ptr.x > slotRect.left - 80 &&
      ptr.x < slotRect.right + 80 &&
      ptr.y > slotRect.top - 80 &&
      ptr.y < slotRect.bottom + 80
    glow.uGlow.value += ((nearCard ? 1 : 0) - glow.uGlow.value) * (1 - Math.exp(-dt / 0.25))
    calm = !nearCard && glow.uGlow.value < 0.02 && (phase === 'assembled' || phase === 'shattered')

    const flying = phase === 'shattering' || phase === 'shattered'
    if (!flying) {
      rebuildAcc += dt
      if (rebuildAcc >= 1 / 45) {
        rebuildAcc = 0
        rebuild(time)
      }
    }

    // Hover pick
    let hovered: Piece | null = null
    if (ptr.has && phase === 'assembled') {
      ndc.set(((ptr.x - hostRect.left) / W) * 2 - 1, -((ptr.y - hostRect.top) / H) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.intersectObjects(
        pieces.map((p) => p.mesh),
        false,
      )[0]
      if (hit) hovered = pieces.find((p) => p.mesh === hit.object) ?? null
    }

    // Flight progress
    const tf = now - flightT0
    let allDone = true
    for (const pc of pieces) {
      // Hover springs (k 170, c 19)
      let liftT = 0
      let txT = 0
      let tyT = 0
      if (pc === hovered) {
        const lx = ptr.x - hcx - group.position.x - pc.cx
        const ly = hcy - ptr.y - group.position.y - pc.cy
        const maxTip = pc.nav ? 0.12 : 0.2
        liftT = (pc.nav ? 18 : 30) * k
        tyT = clamp(lx / pc.hw, -1, 1) * maxTip
        txT = -clamp(ly / pc.hh, -1, 1) * maxTip
      }
      let left = dt
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 120)
        left -= h
        pc.vl += ((liftT - pc.lift) * 170 - pc.vl * 19) * h
        pc.lift += pc.vl * h
        pc.vtx += ((txT - pc.tx) * 170 - pc.vtx * 19) * h
        pc.tx += pc.vtx * h
        pc.vty += ((tyT - pc.ty) * 170 - pc.vty * 19) * h
        pc.ty += pc.vty * h
      }
      pc.hover += ((pc === hovered ? 1 : 0) - pc.hover) * (1 - Math.exp(-dt / 0.14))
      for (const m of [pc.cap, pc.side]) {
        m.iridescence = 0.55 + 0.45 * pc.hover
        m.envMapIntensity = 1 + 0.9 * pc.hover
      }

      // Shatter / fly-back path
      let e = 0
      if (phase === 'shattering' || phase === 'shattered') {
        const p = clamp((tf - pc.fl.delay) / FLIGHT, 0, 1)
        if (p < 1) allDone = false
        e = p * p * p
      } else if (phase === 'returning' || phase === 'entering') {
        const p = clamp((tf - pc.fl.delay) / FLIGHT, 0, 1)
        if (p < 1) allDone = false
        e = 1 - easeOutBack(p)
      }
      const t = e * FLIGHT
      const vel = pc.fl.vel
      pc.mesh.position.set(pc.cx + vel.x * t, pc.cy + vel.y * t + 0.5 * G * k * t * t, pc.lift + vel.z * t)
      euler.set(pc.tx, pc.ty, 0)
      tipQ.setFromEuler(euler)
      flyQ.setFromAxisAngle(pc.fl.axis, pc.fl.spin * e)
      pc.mesh.quaternion.copy(flyQ).multiply(tipQ)
      const op = phase === 'idle' ? 0 : 1 - smooth(0.5, 1, e)
      pc.cap.opacity = op
      pc.side.opacity = op
      pc.mesh.visible = op > 0.002
    }

    if (allDone) {
      if (phase === 'shattering') setPhase('shattered')
      else if (phase === 'returning' || phase === 'entering') setPhase('assembled')
    }
  }

  let calm = false
  let lastDraw = 0
  function frame() {
    raf = 0
    if (disposed || !inView) return
    const now = performance.now() / 1000
    // At rest with the pointer away from the card, only the slow breathing moves: 20fps is
    // enough for that and saves most of the cost of the WebGL pass and geometry rebuilds.
    if (calm && now - lastDraw < 0.05) {
      raf = requestAnimationFrame(frame)
      return
    }
    lastDraw = now
    const dt = last ? Math.min(0.05, now - last) : 1 / 60
    last = now
    update(dt, now)
    renderer.render(scene, camera)
    if (!readySent) {
      readySent = true
      o.onReady()
    }
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (!raf && !disposed) {
      last = 0
      raf = requestAnimationFrame(frame)
    }
  }

  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting
      if (inView) start()
    },
    { rootMargin: '100px' },
  )
  io.observe(o.host)
  const ro = new ResizeObserver(() => layout())
  ro.observe(o.host)
  ro.observe(o.slot)

  layout()
  drawPage()
  rebuild(0)
  // Enter with the fly-in
  planFlights()
  flightT0 = performance.now() / 1000 + 0.15
  setPhase('entering')
  start()

  return {
    shatter() {
      if (phase !== 'assembled') return
      planFlights()
      flightT0 = performance.now() / 1000
      setPhase('shattering')
    },
    restore() {
      if (phase !== 'shattered' && phase !== 'shattering') return
      // Same paths back; the definitions fade out first.
      pieces.forEach((pc, i) => {
        pc.fl.delay = i * 0.03
      })
      flightT0 = performance.now() / 1000 + 0.2
      setPhase('returning')
    },
    setTheme() {
      primary = readPrimary()
      glow.uGlowCol.value.setRGB(primary[0] / 255, primary[1] / 255, primary[2] / 255, THREE.SRGBColorSpace)
      drawPage()
    },
    destroy() {
      disposed = true
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onOut)
      window.removeEventListener('blur', onBlur)
      for (const pc of pieces) {
        pc.mesh.geometry.dispose()
        pc.cap.dispose()
        pc.side.dispose()
      }
      tex.dispose()
      envRT.dispose()
      pmrem.dispose()
      room.dispose()
      renderer.dispose()
    },
  }
}
