import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/*
 * The lab agent as a point cloud: a bust drawn from soft glowing dots, a wraparound visor and two ear
 * modules, assembled from a loader ring, lit by the visitor's cursor.
 *
 * Kept cheap for a section inside a long page: the dots are built in a worker, the model only
 * loads when the stage comes near, and the render loop runs only while the stage is on screen and
 * the tab is visible.
 */

/* The bust model (GLB) is loaded from this external URL; point it at your own model to change it. */
export const MODEL_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261115_071021_742152ba-5554-4270-9dc5-286bcff36a1a.glb'

type Built = {
  count: number
  position: Float32Array
  normal: Float32Array
  part: Float32Array
  rand: Float32Array
  shade: Float32Array
  glint: [number, number]
  ms: number
}

export type EngineCallbacks = {
  onProgress: (p: number) => void
  onReady: () => void
  onError: () => void
}

const TARGET = new THREE.Vector3(0, -0.15, 0)
const TAN = Math.tan((15 * Math.PI) / 180)
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)

/*
 * Colours here are plain sRGB numbers end to end: the renderer outputs without colour-space
 * conversion, so the theme colour read off the page lands on screen exactly as the page shows it.
 */
const raw = (r: number, g: number, b: number) => {
  const c = new THREE.Color()
  c.r = r
  c.g = g
  c.b = b
  return c
}
const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16)
  return raw(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}


const BUST_VERT = /* glsl */ `
  attribute float aRand;
  attribute float aPart;
  attribute vec2 aShade;
  uniform float uTime, uAssemble, uSize, uGlint, uShine, uRingRadius, uGain;
  uniform vec2 uHead;
  uniform vec3 uLight, uRingCenter;
  varying float vB, vAlpha, vShine, vGlint, vLens, vTech;

  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }

  void main() {
    float r2 = fract(sin(aRand * 91.7) * 43758.5453);
    vec3 home = position;

    // Head turn about the base of the neck; the shoulders follow at a quarter.
    float head = smoothstep(-1.3, -0.6, home.y);
    mat3 R = rotY(uHead.x * (0.25 + 0.75 * head)) * rotX(uHead.y * head);
    vec3 piv = vec3(0., -1., 0.);
    vec3 turned = R * (home - piv) + piv;
    vec3 n = normalize(R * normal);

    // Breathing along the normal.
    turned += n * sin(uTime * 1.4 + aRand * 60.) * 0.006;

    // Entrance: leave the loader ring (filled from 12 o'clock, clockwise) and arc into place.
    float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0., 1.);
    float e = t < 0.5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
    float ang = aRand * 6.2831853 - 1.5707963;
    float rr = uRingRadius * (1. + (r2 - 0.5) * 0.06);
    vec3 start = uRingCenter + vec3(cos(ang) * rr, -sin(ang) * rr, 0.);
    vec3 p = mix(start, turned, e) + vec3(sin(aRand * 40. + uTime * 0.3), cos(aRand * 31.), 0.9 + r2 * 1.4) * sin(e * 3.1415926) * 0.45;

    vec3 toL = uLight - p;
    float lit = max(dot(n, normalize(toL)), 0.) / (1. + dot(toL, toL) * 0.32);
    float key = max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.);
    float facing = (normalMatrix * n).z;
    float rim = pow(1. - abs(facing), 3.);

    float b = 0.3 + key * 0.22 + lit * 1.5 + rim * 0.14;
    b *= mix(0.55, 1., smoothstep(-0.3, 0.25, facing));
    float ridge = aShade.x;
    b *= ridge > 0. ? 1. + ridge * 0.7 : 1. + ridge * 0.5;
    b += aShade.y * (0.26 + key * 0.3);

    float isFrame = step(2.5, aPart) * step(aPart, 3.5);
    float isLens = step(3.5, aPart) * step(aPart, 4.5);
    float isEar = step(4.5, aPart) * step(aPart, 5.5);
    float isFin = step(5.5, aPart);
    b *= mix(1., 0.92, isFrame);
    b *= mix(1., 0.6 * (0.86 + 0.14 * sin(uTime * 2.2)), isLens);
    b *= mix(1., 0.95, isEar);
    b *= mix(1., 0.9, isFin);
    b *= 0.7 + r2 * 0.5;

    float g = step(2.5, aPart) * smoothstep(0.09, 0., abs(home.x - uGlint));
    b += g * 1.2;

    float band = turned.y - turned.x * 0.5 - uShine;
    float shine = exp(-band * band * 4.);
    b += shine * 1.3;

    vB = b * uGain;
    vAlpha = mix(0.75, 1., e);
    vShine = shine;
    vGlint = g;
    vLens = isLens;
    vTech = isFrame * 0.72 + isEar * 0.55 + isFin * 0.5;

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_PointSize = uSize * (0.45 + r2 * r2 * 1.3) * (1. + shine * 0.6) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const BUST_FRAG = /* glsl */ `
  uniform vec3 uInk, uTech, uCream;
  varying float vB, vAlpha, vShine, vGlint, vLens, vTech;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;
    float a = exp(-16. * r2) * vAlpha;
    vec3 ink = mix(uInk, uCream, vShine * 0.6);
    ink = mix(ink, uTech, vLens * 0.9);
    ink = mix(ink, uTech, vTech);
    ink = mix(ink, uTech, vGlint * 0.7);
    vec3 col = ink * vB * a;
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
  }
`

const LIGHT_VERT = /* glsl */ `
  uniform float uOn, uDpr;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    gl_PointSize = 240. * uDpr * uOn / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const LIGHT_FRAG = /* glsl */ `
  uniform float uOn;
  uniform vec3 uColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.;
    float core = smoothstep(0.14, 0.08, r);
    float glow = exp(-4. * r) * 0.45 + exp(-12. * r) * 0.7;
    vec3 col = mix(uColor, vec3(1.), core) * (core + glow) * uOn;
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
  }
`

const DUST_VERT = /* glsl */ `
  attribute float aRand;
  uniform float uTime, uDpr;
  varying float vR;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + 6. + uTime * (0.03 + aRand * 0.05), 12.) - 6.;
    p.x += sin(uTime * 0.2 + aRand * 40.) * 0.15;
    vR = aRand;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_PointSize = 22. * uDpr * (0.5 + aRand) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const DUST_FRAG = /* glsl */ `
  uniform float uOn;
  uniform vec3 uInk;
  varying float vR;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;
    vec3 col = uInk * (0.1 + vR * 0.18) * exp(-16. * r2) * uOn;
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
  }
`

const ADDITIVE = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
} as const

export class DotAgentEngine {
  private host: HTMLElement
  private cb: EngineCallbacks
  private reduce: boolean
  private total: number
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private bust?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private light: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private worker?: Worker
  private abort = new AbortController()
  private ro: ResizeObserver
  private io: IntersectionObserver
  private raf = 0
  private last = 0
  private t = 0
  private started = false
  private ready = false
  private visible = false
  private dpr = 1
  private glintRange: [number, number] = [-1, 1]
  private lightOn = 0
  private dustOn = 0
  private lightPos = new THREE.Vector3(-1.4, 1.2, 1.6)
  private headPos = new THREE.Vector2()
  private ndc = new THREE.Vector2()
  private pointer = false
  private lastTouch = 0
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.6)
  private hit = new THREE.Vector3()
  private disposed = false

  constructor(host: HTMLElement, cb: EngineCallbacks, opts: { reduce: boolean; total: number }) {
    this.host = host
    this.cb = cb
    this.reduce = opts.reduce
    this.total = opts.total
    // Transparent canvas: dots float over the page. Every shader writes premultiplied colour with
    // alpha = its brightest channel, and blending is pure addition, so glows add up over the page.
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.dpr = Math.min(devicePixelRatio || 1, 1.5)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
    host.appendChild(this.renderer.domElement)

    const additive = ADDITIVE

    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
    this.light = new THREE.Points(
      lg,
      new THREE.ShaderMaterial({
        ...additive,
        vertexShader: LIGHT_VERT,
        fragmentShader: LIGHT_FRAG,
        uniforms: { uOn: { value: 0 }, uDpr: { value: this.dpr }, uColor: { value: new THREE.Color() } },
      }),
    )
    this.light.frustumCulled = false

    const D = 900
    const dp = new Float32Array(D * 3)
    const dr = new Float32Array(D)
    for (let i = 0; i < D; i++) {
      dp[i * 3] = (Math.random() * 2 - 1) * 9
      dp[i * 3 + 1] = (Math.random() * 2 - 1) * 6
      dp[i * 3 + 2] = -6 + Math.random() * 8
      dr[i] = Math.random()
    }
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3))
    dg.setAttribute('aRand', new THREE.BufferAttribute(dr, 1))
    this.dust = new THREE.Points(
      dg,
      new THREE.ShaderMaterial({
        ...additive,
        vertexShader: DUST_VERT,
        fragmentShader: DUST_FRAG,
        uniforms: { uTime: { value: 0 }, uDpr: { value: this.dpr }, uOn: { value: 0 }, uInk: { value: new THREE.Color() } },
      }),
    )
    this.dust.frustumCulled = false
    this.scene.add(this.dust, this.light)

    this.applyColors()
    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      this.sync()
    })
    this.io.observe(host)
    document.addEventListener('visibilitychange', this.sync)
    window.addEventListener('portfolio:theme', this.applyColors)
    host.addEventListener('pointermove', this.onPointer)
    host.addEventListener('pointerdown', this.onPointer)
    host.addEventListener('pointerleave', this.onLeave)
  }

  /* ── Loading ─────────────────────────────────────────────────────── */

  async load(url = MODEL_URL) {
    try {
      const res = await fetch(url, { signal: this.abort.signal })
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
      const size = Number(res.headers.get('content-length')) || 0
      const reader = res.body.getReader()
      const chunks: Uint8Array[] = []
      let got = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        got += value.length
        this.cb.onProgress(size ? got / size : Math.min(0.95, got / 1.5e6))
      }
      const buf = new Uint8Array(got)
      let o = 0
      for (const c of chunks) {
        buf.set(c, o)
        o += c.length
      }
      const gltf = await new GLTFLoader().parseAsync(buf.buffer, '')
      if (this.disposed) return
      gltf.scene.updateMatrixWorld(true)
      let mesh: THREE.Mesh | undefined
      gltf.scene.traverse((o) => {
        if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh
      })
      if (!mesh) throw new Error('no mesh')
      const g = mesh.geometry.clone()
      g.applyMatrix4(mesh.matrixWorld)
      if (!g.attributes.normal) g.computeVertexNormals()
      const pos = new Float32Array(g.attributes.position.array)
      const nrm = new Float32Array(g.attributes.normal.array)
      const index = g.index ? new Uint32Array(g.index.array) : null
      g.dispose()

      const built = await this.build(pos, nrm, index)
      if (this.disposed) return
      this.cb.onProgress(1)
      this.makeBust(built)
      if (!this.reduce) await new Promise((r) => setTimeout(r, 380))
      if (this.disposed) return
      this.started = true
      this.t = 0
      this.sync()
    } catch (err) {
      if (!this.disposed) {
        console.warn('[dot-agent]', err)
        this.cb.onError()
      }
    }
  }

  private build(pos: Float32Array, nrm: Float32Array, index: Uint32Array | null) {
    return new Promise<Built>((resolve, reject) => {
      this.worker = new Worker(new URL('./build.worker.ts', import.meta.url))
      this.worker.onmessage = (e: MessageEvent<Built>) => {
        resolve(e.data)
        this.worker?.terminate()
        this.worker = undefined
      }
      this.worker.onerror = (e) => reject(e)
      const transfer: Transferable[] = [pos.buffer, nrm.buffer]
      if (index) transfer.push(index.buffer)
      this.worker.postMessage({ pos, nrm, index, total: this.total, seed: 66000 }, transfer)
    })
  }

  private makeBust(b: Built) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(b.position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(b.rand, 1))
    g.setAttribute('aPart', new THREE.BufferAttribute(b.part, 1))
    g.setAttribute('aShade', new THREE.BufferAttribute(b.shade, 2))
    this.glintRange = b.glint
    const m = new THREE.ShaderMaterial({
      ...ADDITIVE,
      vertexShader: BUST_VERT,
      fragmentShader: BUST_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: this.reduce ? 1 : 0 },
        uSize: { value: 26 },
        uGain: { value: 1 },
        uGlint: { value: -9 },
        uShine: { value: 99 },
        uHead: { value: new THREE.Vector2() },
        uLight: { value: this.lightPos },
        uRingCenter: { value: TARGET.clone() },
        uRingRadius: { value: 1 },
        uInk: { value: new THREE.Color() },
        uTech: { value: new THREE.Color() },
        uCream: { value: new THREE.Color() },
      },
    })
    this.bust = new THREE.Points(g, m)
    this.bust.frustumCulled = false
    this.scene.add(this.bust)
    this.applyColors()
    this.resize()
  }

  /* ── Look ────────────────────────────────────────────────────────── */

  private applyColors = () => {
    const cs = getComputedStyle(this.host)
    const rgb = cs.getPropertyValue('--primary-rgb').trim().split(/[\s,/]+/).map(Number)
    const tech = rgb.length >= 3 && rgb.every((v) => !Number.isNaN(v)) ? raw(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255) : hex('#bca6ff')
    const ink = hex('#c9cedc').lerp(tech, 0.14)
    const cream = hex('#f6f3ff').lerp(tech, 0.08)
    const lm = this.light.material.uniforms
    lm.uColor.value.copy(cream)
    this.dust.material.uniforms.uInk.value.copy(ink)
    if (this.bust) {
      const u = this.bust.material.uniforms
      u.uInk.value.copy(ink)
      u.uTech.value.copy(tech)
      u.uCream.value.copy(cream)
    }
    if (!this.raf) this.renderer.render(this.scene, this.camera)
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(w, h, false)
    const aspect = w / h
    this.camera.aspect = aspect
    const dist = Math.max(2.35 / TAN, 1.7 / (TAN * aspect))
    this.camera.position.set(0, TARGET.y, dist)
    this.camera.lookAt(TARGET)
    this.camera.updateProjectionMatrix()
    const perPx = (2 * dist * TAN) / h
    if (this.bust) {
      const u = this.bust.material.uniforms
      u.uRingRadius.value = 92 * perPx
      // The source fills a whole screen; inside a smaller stage the dots shrink with it.
      const k = Math.min(1, Math.max(0.5, h / 900))
      u.uSize.value = 26 * this.dpr * k
      // The same dots in a smaller frame pile up brighter; ease them back.
      u.uGain.value = Math.max(0.62, Math.pow(k, 1.3))
    }
    if (!this.raf) this.renderer.render(this.scene, this.camera)
  }

  /* ── Pointer ─────────────────────────────────────────────────────── */

  private onPointer = (e: PointerEvent) => {
    const r = this.host.getBoundingClientRect()
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.pointer = true
    if (e.pointerType !== 'mouse') this.lastTouch = performance.now()
    else this.lastTouch = 0
  }
  private onLeave = () => {
    this.pointer = false
  }

  /* ── Loop ────────────────────────────────────────────────────────── */

  private sync = () => {
    const run = this.started && this.visible && !document.hidden && !this.disposed
    if (run && !this.raf) {
      this.last = 0
      this.raf = requestAnimationFrame(this.frame)
    } else if (!run && this.raf) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    }
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60
    this.last = now
    this.t += dt
    const t = this.t
    const bust = this.bust
    if (!bust) return
    const u = bust.material.uniforms
    const reduce = this.reduce

    const assemble = reduce ? 1 : Math.min(1, t / 2.6)
    u.uAssemble.value = assemble
    u.uTime.value = reduce ? 0 : t
    this.dust.material.uniforms.uTime.value = reduce ? 0 : t

    this.lightOn = reduce ? 1 : this.lightOn + (Math.min(1, 1.6 * assemble) - this.lightOn) * ease(dt, 4)
    this.dustOn = reduce ? 1 : this.dustOn + (1 - this.dustOn) * ease(dt, 0.8)
    this.light.material.uniforms.uOn.value = this.lightOn
    this.dust.material.uniforms.uOn.value = this.dustOn

    if (!this.ready && assemble > 0.55) {
      this.ready = true
      this.cb.onReady()
    }

    // One diagonal shine, once.
    if (!reduce && t >= 2.34 && t <= 4.54) {
      const s = (t - 2.34) / 2.2
      u.uShine.value = 2.8 - (1 - (1 - s) * (1 - s)) * 7.4
    } else u.uShine.value = 99

    // Scanner glint across the visor and ear modules every 4.2 s.
    if (!reduce && t >= 4.6) {
      const ph = (t - 4.6) % 4.2
      const [a, b] = this.glintRange
      u.uGlint.value = ph < 0.9 ? a - 0.15 + (b - a + 0.3) * (ph / 0.9) : -9
    } else u.uGlint.value = -9

    // The cursor is a light; the head turns to look at it. With no pointer, the light orbits.
    const touchGone = this.lastTouch && performance.now() - this.lastTouch > 1500
    const target = new THREE.Vector3()
    let hx: number, hy: number, headRate: number
    if (this.pointer && !touchGone) {
      this.ray.setFromCamera(this.ndc, this.camera)
      if (this.ray.ray.intersectPlane(this.plane, this.hit)) target.copy(this.hit)
      else target.copy(this.lightPos)
      hx = 0.5 * this.ndc.x
      hy = 0.18 * this.ndc.y
      headRate = 3
    } else {
      target.set(1.9 * Math.sin(0.45 * t), 0.5 + 0.8 * Math.cos(0.33 * t), 2.6)
      hx = 0.35 * Math.sin(0.45 * t)
      hy = 0.12 * Math.cos(0.33 * t)
      headRate = 1.5
    }
    if (reduce) this.lightPos.copy(target)
    else this.lightPos.lerp(target, ease(dt, 5))
    if (!reduce) {
      this.headPos.x += (hx - this.headPos.x) * ease(dt, headRate)
      this.headPos.y += (hy - this.headPos.y) * ease(dt, headRate)
    }
    u.uHead.value.set(this.headPos.x, -this.headPos.y)
    this.light.position.copy(this.lightPos)

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.worker?.terminate()
    this.ro.disconnect()
    this.io.disconnect()
    document.removeEventListener('visibilitychange', this.sync)
    window.removeEventListener('portfolio:theme', this.applyColors)
    this.host.removeEventListener('pointermove', this.onPointer)
    this.host.removeEventListener('pointerdown', this.onPointer)
    this.host.removeEventListener('pointerleave', this.onLeave)
    this.scene.traverse((o) => {
      const p = o as THREE.Points
      if (p.geometry) p.geometry.dispose()
      if (p.material) (p.material as THREE.Material).dispose()
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
