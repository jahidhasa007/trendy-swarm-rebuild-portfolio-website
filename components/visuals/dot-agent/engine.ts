import * as THREE from 'three'

/*
 * The lab hologram: a full-body figure drawn from tens of thousands of glowing dots (the template ships a plain mannequin), standing on a projection
 * pad. The dots were sampled offline from a cut-out illustration (brightness sets how many dots
 * land on a spot and how bright they are). Her depth is inflated from the outline into round
 * cross-sections, a dimmer back half sits behind, and every dot carries a normal, so she turns
 * about 35 degrees and still reads as a body. All of it ships as one binary in /public.
 *
 * She blinks, floats a little, tilts her head toward the visitor's cursor (which is also a small
 * light), and a scan band rises through her now and then. The loop runs only while the stage is
 * on screen and the tab is visible.
 */

export const DATA_URL = '/lab/holo-figure.bin'

/* Binary layout: 'HOL2', uint32 count, 6 float32 (eyeY, eyeLX, eyeRX, floorY, neckY, padX),
   then per dot int16 x, y, z (×8000), uint8 brightness, uint8 part,
   int8 normal x, y, z (×127), one pad byte. */
const HEADER = 32
const STRIDE = 12
/* Parts: 0 body, 1 eye, 2 projection pad, 3 sparkle, 4 head. */

export type EngineCallbacks = {
  onProgress: (p: number) => void
  onReady: () => void
  onError: () => void
}

const TARGET = new THREE.Vector3(0, -0.3, 0)
const TAN = Math.tan((15 * Math.PI) / 180)
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)

/*
 * Colours are plain sRGB numbers end to end: the renderer outputs without colour-space conversion,
 * so the theme colour read off the page lands on screen exactly as the page shows it.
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

const HOLO_VERT = /* glsl */ `
  attribute float aRand;
  attribute float aLum;
  attribute float aPart;
  uniform float uTime, uAssemble, uSize, uGain, uBlink, uFloat, uScan, uRingRadius, uNeckY, uFloorY, uPadX, uFlicker;
  uniform vec3 uEye, uLight, uRingCenter;
  uniform vec3 uHead; // extra yaw, roll, pitch on top of the body turn
  uniform float uBodyYaw;
  varying float vB, vAlpha, vLum, vTech, vSpark;

  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }

  const float EYE_KEEP = 0.66; // share of the drawn eye size that stays an eye

  void main() {
    float r2 = fract(sin(aRand * 91.7) * 43758.5453);
    float isEye = step(0.5, aPart) * step(aPart, 1.5);
    float isPad = step(1.5, aPart) * step(aPart, 2.5);
    float isSpark = step(2.5, aPart) * step(aPart, 3.5);
    float isFig = 1. - isPad - isSpark;
    vec3 home = position;

    // The illustration's eyes are drawn very large. Only the inner part of each eye stays an eye;
    // a thin band along the top becomes the lash line and the rest of the old eye reads as skin.
    // Eye ellipses measured from the data: half-width 0.0585, half-height 0.046.
    float lum = aLum;
    if (isEye > 0.5) {
      float cx = home.x < (uEye.y + uEye.z) * 0.5 ? uEye.y : uEye.z;
      vec2 q = vec2((home.x - cx) / 0.0585, (home.y - uEye.x) / 0.046);
      float d = length(q);
      if (d > EYE_KEEP) {
        isEye = 0.;
        lum = d < EYE_KEEP + 0.16 && q.y > -0.15 ? 0.2 : 0.62;
      }
    }

    // Blink: the eye dots fold onto the lash line.
    if (isEye > 0.5) home.y = uEye.x + (home.y - uEye.x) * (1. - uBlink * 0.92) + uBlink * 0.006;

    // Head turns and tilts about the neck, blended in just above the chin.
    float head = isFig * smoothstep(uNeckY - 0.14, uNeckY + 0.06, home.y);
    vec3 piv = vec3(0.05, uNeckY, 0.);
    mat3 H = rotY(uHead.x * head) * rotZ(uHead.y * head) * rotX(uHead.z * head);
    vec3 p0 = H * (home - piv) + piv;
    vec3 n = H * normal;

    // The whole figure turns a little (2.5D parallax) and floats above the pad.
    vec3 bp = vec3(uPadX, 0., 0.);
    p0 = mix(p0, rotY(uBodyYaw) * (p0 - bp) + bp, 1. - isPad);
    n = normalize(mix(n, rotY(uBodyYaw) * n, 1. - isPad));
    p0.y += uFloat * isFig;
    p0 += isFig * vec3(0., 0., sin(uTime * 1.3 + aRand * 50.) * 0.004);

    // Sparkles drift slowly round her.
    if (isSpark > 0.5) {
      float a = uTime * (0.05 + r2 * 0.06) + aRand * 6.2831853;
      p0.x += sin(a) * 0.08;
      p0.y += sin(a * 1.3 + 2.) * 0.12 + uFloat;
    }

    // Entrance: leave the loader ring (filled from 12 o'clock, clockwise) and arc into place.
    float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0., 1.);
    float e = t < 0.5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
    float ang = aRand * 6.2831853 - 1.5707963;
    float rr = uRingRadius * (1. + (r2 - 0.5) * 0.06);
    vec3 start = uRingCenter + vec3(cos(ang) * rr, -sin(ang) * rr, 0.);
    vec3 p = mix(start, p0, e) + vec3(sin(aRand * 40. + uTime * 0.3), cos(aRand * 31.), 0.9 + r2 * 1.4) * sin(e * 3.1415926) * 0.45;

    // Brightness: the picture itself, a soft pool from the cursor light, hologram scanlines and
    // the rising scan band.
    float b = 0.06 + pow(lum, 1.35) * 0.9;
    vec3 toL = uLight - p;
    float lit = max(dot(n, normalize(toL)), 0.) / (1. + dot(toL, toL) * 0.45);
    b += isFig * (0.2 + lum * 0.5) * (0.35 + lit * 1.6);
    // Dots turned away from the camera fade, so the back half only shows as volume at the sides.
    float facing = (viewMatrix * vec4(n, 0.)).z;
    b *= mix(1., mix(0.14, 1., smoothstep(-0.3, 0.45, facing)), isFig);
    b *= isFig * (0.86 + 0.14 * sin(p.y * 260. - uTime * 3.)) + (1. - isFig);
    float band = p.y - uScan;
    float scan = isFig * exp(-band * band * 90.);
    b += scan * (0.5 + lum);
    b *= 0.78 + r2 * 0.4;
    // Eyes glow in the theme colour so they read even when she is small.
    b = mix(b, (0.38 + lum * 0.62) * (1. - uBlink * 0.35), isEye);

    // Projection pad: rings with a ripple running outward, brighter when she dips toward it.
    vec2 rp = vec2(home.x - uPadX, (home.y - uFloorY) / 0.36);
    float rad = length(rp);
    float wave = exp(-pow((rad - fract(uTime * 0.32) * 0.95) * 9., 2.));
    b = mix(b, lum * (1.1 + 0.3 * sin(uTime * 2.)) * (1. - uFloat * 3.) + wave * 0.9, isPad);

    // Sparkles twinkle.
    float tw = pow(max(0., sin(uTime * (0.9 + r2 * 1.4) + aRand * 40.)), 14.);
    b = mix(b, tw * 1.6, isSpark);

    b *= uFlicker;
    vB = b * uGain;
    vAlpha = mix(0.75, 1., e);
    vLum = mix(lum, 0.2, isPad);
    vTech = max(isPad * 0.6, isEye * 0.8);
    vSpark = isSpark;

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float s = mix(0.55 + r2 * r2 * 1.1, 1.2 + r2 * 0.8, isPad) * (1. + scan * 0.5) * (1. + isSpark * tw * 2.2) * (1. + isEye * 0.12);
    gl_PointSize = uSize * s / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const HOLO_FRAG = /* glsl */ `
  uniform vec3 uTech, uCream;
  varying float vB, vAlpha, vLum, vTech, vSpark;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;
    float a = exp(-16. * r2) * vAlpha;
    // Sparkles get a small four-point star.
    float star = (exp(-abs(c.x) * 60.) + exp(-abs(c.y) * 60.)) * exp(-r2 * 10.) * vSpark;
    a = mix(a, max(a, star), vSpark);
    // Shadows sit in the theme colour, highlights go to cream, like a projected hologram.
    vec3 ink = mix(uTech, uCream, smoothstep(0.28, 0.95, vLum));
    ink = mix(ink, uTech, vTech);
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

/* Every shader writes premultiplied colour with alpha = its brightest channel, and blending is
   pure addition, so glows add up over the page through the transparent canvas. */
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
  private holo?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private light: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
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
  private lightOn = 0
  private dustOn = 0
  private lightPos = new THREE.Vector3(-1.4, 1.2, 1.6)
  private head = new THREE.Vector3()
  private bodyYaw = 0
  private ndc = new THREE.Vector2()
  private pointer = false
  private lastTouch = 0
  private nextBlink = 2.2
  private blinkAt = -9
  private doubleBlink = false
  private nextScan = 5
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.2)
  private hit = new THREE.Vector3()
  private disposed = false

  constructor(host: HTMLElement, cb: EngineCallbacks, opts: { reduce: boolean; total: number }) {
    this.host = host
    this.cb = cb
    this.reduce = opts.reduce
    this.total = opts.total
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.dpr = Math.min(devicePixelRatio || 1, 1.5)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
    host.appendChild(this.renderer.domElement)

    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
    this.light = new THREE.Points(
      lg,
      new THREE.ShaderMaterial({
        ...ADDITIVE,
        vertexShader: LIGHT_VERT,
        fragmentShader: LIGHT_FRAG,
        uniforms: { uOn: { value: 0 }, uDpr: { value: this.dpr }, uColor: { value: new THREE.Color() } },
      }),
    )
    this.light.frustumCulled = false

    const D = 700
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
        ...ADDITIVE,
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
    window.addEventListener('xay:theme', this.applyColors)
    host.addEventListener('pointermove', this.onPointer)
    host.addEventListener('pointerdown', this.onPointer)
    host.addEventListener('pointerleave', this.onLeave)
  }

  /* ── Loading ─────────────────────────────────────────────────────── */

  async load(url = DATA_URL) {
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
        this.cb.onProgress(size ? got / size : Math.min(0.95, got / 8.1e5))
      }
      const buf = new Uint8Array(got)
      let o = 0
      for (const c of chunks) {
        buf.set(c, o)
        o += c.length
      }
      if (this.disposed) return
      this.makeHolo(buf.buffer)
      this.cb.onProgress(1)
      if (!this.reduce) await new Promise((r) => setTimeout(r, 380))
      if (this.disposed) return
      await this.waitForStage()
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

  private makeHolo(data: ArrayBuffer) {
    const dv = new DataView(data)
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'HOL2') throw new Error('bad data')
    const all = dv.getUint32(4, true)
    const f = (i: number) => dv.getFloat32(8 + i * 4, true)
    const [eyeY, eyeL, eyeR, floorY, neckY, padX] = [f(0), f(1), f(2), f(3), f(4), f(5)]
    // Dots are stored shuffled, so any prefix is an even sample: phones take fewer.
    const n = Math.min(all, this.total)
    const pos = new Float32Array(n * 3)
    const lum = new Float32Array(n)
    const part = new Float32Array(n)
    const rand = new Float32Array(n)
    const nrm = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const o = HEADER + i * STRIDE
      pos[i * 3] = dv.getInt16(o, true) / 8000
      pos[i * 3 + 1] = dv.getInt16(o + 2, true) / 8000
      pos[i * 3 + 2] = dv.getInt16(o + 4, true) / 8000
      lum[i] = dv.getUint8(o + 6) / 255
      part[i] = dv.getUint8(o + 7)
      nrm[i * 3] = dv.getInt8(o + 8) / 127
      nrm[i * 3 + 1] = dv.getInt8(o + 9) / 127
      nrm[i * 3 + 2] = dv.getInt8(o + 10) / 127
      // Entrance order sweeps up from the feet, with some scatter.
      const h = Math.sin(i * 12.9898) * 43758.5453
      const jitter = h - Math.floor(h)
      rand[i] = Math.min(0.999, Math.max(0, 0.72 * (1 - (pos[i * 3 + 1] + 2.3) / 4.5) + 0.28 * jitter))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
    g.setAttribute('aLum', new THREE.BufferAttribute(lum, 1))
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 1))
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1))
    const m = new THREE.ShaderMaterial({
      ...ADDITIVE,
      vertexShader: HOLO_VERT,
      fragmentShader: HOLO_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: this.reduce ? 1 : 0 },
        uSize: { value: 18 },
        uGain: { value: 1 },
        uBlink: { value: 0 },
        uFloat: { value: 0 },
        uScan: { value: 99 },
        uFlicker: { value: 1 },
        uNeckY: { value: neckY },
        uFloorY: { value: floorY },
        uPadX: { value: padX },
        uEye: { value: new THREE.Vector3(eyeY, eyeL, eyeR) },
        uHead: { value: new THREE.Vector3() },
        uBodyYaw: { value: 0 },
        uLight: { value: this.lightPos },
        uRingCenter: { value: TARGET.clone() },
        uRingRadius: { value: 1 },
        uTech: { value: new THREE.Color() },
        uCream: { value: new THREE.Color() },
      },
    })
    this.holo = new THREE.Points(g, m)
    this.holo.frustumCulled = false
    this.scene.add(this.holo)
    this.applyColors()
    this.resize()
  }

  /* ── Look ────────────────────────────────────────────────────────── */

  private applyColors = () => {
    const cs = getComputedStyle(this.host)
    const rgb = cs.getPropertyValue('--primary-rgb').trim().split(/[\s,/]+/).map(Number)
    const tech = rgb.length >= 3 && rgb.every((v) => !Number.isNaN(v)) ? raw(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255) : hex('#bca6ff')
    const ink = hex('#c9cedc').lerp(tech, 0.14)
    const cream = hex('#f6f3ff').lerp(tech, 0.1)
    this.light.material.uniforms.uColor.value.copy(cream)
    this.dust.material.uniforms.uInk.value.copy(ink)
    if (this.holo) {
      const u = this.holo.material.uniforms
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
    // Fit her head to the pad's bottom edge, and the sparkles side to side.
    const dist = Math.max(2.4 / TAN, 1.5 / (TAN * aspect))
    this.camera.position.set(0, TARGET.y, dist)
    this.camera.lookAt(TARGET)
    this.camera.updateProjectionMatrix()
    const perPx = (2 * dist * TAN) / h
    if (this.holo) {
      const u = this.holo.material.uniforms
      u.uRingRadius.value = 92 * perPx
      const k = Math.min(1, Math.max(0.55, h / 900))
      u.uSize.value = 18 * this.dpr * k
      // The same dots packed into a smaller frame pile up brighter; ease them back.
      u.uGain.value = 0.85 * Math.max(0.45, Math.pow(k, 1.3))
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

  /*
   * The data loads a screen early, but she only assembles once the visitor can see it happen: half
   * the stage on screen, and not while the agent swarm still has the stage waiting to be built.
   */
  private waitForStage() {
    if (this.reduce) return Promise.resolve()
    return new Promise<void>((resolve) => {
      let ratio = 0
      let poll = 0
      const finish = () => {
        clearTimeout(poll)
        io.disconnect()
        resolve()
      }
      const check = () => {
        clearTimeout(poll)
        if (this.disposed) return finish()
        if (ratio < 0.5) return
        if (this.host.closest('[data-swarm="pending"]')) {
          poll = window.setTimeout(check, 150)
          return
        }
        finish()
      }
      const io = new IntersectionObserver(
        ([e]) => {
          ratio = e.intersectionRatio
          check()
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] },
      )
      io.observe(this.host)
    })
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

  /* Eyes-closed amount for a blink that started `s` seconds ago: quick close, tiny hold, softer open. */
  private blinkCurve(s: number) {
    if (s < 0) return 0
    if (s < 0.07) return s / 0.07
    if (s < 0.1) return 1
    if (s < 0.2) return 1 - (s - 0.1) / 0.1
    return 0
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60
    this.last = now
    this.t += dt
    const t = this.t
    const holo = this.holo
    if (!holo) return
    const u = holo.material.uniforms
    const reduce = this.reduce

    const assemble = reduce ? 1 : Math.min(1, t / 2.8)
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
    if (reduce) {
      this.renderer.render(this.scene, this.camera)
      return
    }

    // Blinks every few seconds, sometimes twice in a row.
    if (t >= this.nextBlink) {
      this.blinkAt = t
      this.doubleBlink = Math.random() < 0.25
      this.nextBlink = t + 2.4 + Math.random() * 3.4
    }
    const s = t - this.blinkAt
    u.uBlink.value = Math.max(this.blinkCurve(s), this.doubleBlink ? this.blinkCurve(s - 0.26) : 0)

    // Float, and a rare hologram flicker.
    u.uFloat.value = 0.045 * Math.sin(t * 1.15) + 0.015 * Math.sin(t * 2.7)
    const fl = Math.sin(t * 17) * Math.sin(t * 5.3)
    u.uFlicker.value = fl > 0.985 ? 0.72 : 1

    // A scan band rises through her: once after the entrance, then every 6-9 s.
    if (t >= this.nextScan) {
      const ph = (t - this.nextScan) / 1.6
      if (ph >= 1) {
        this.nextScan = t + 6 + Math.random() * 3
        u.uScan.value = 99
      } else u.uScan.value = -2.3 + ph * ph * (3 - 2 * ph) * 4.6
    } else u.uScan.value = 99

    // The cursor is a light; she turns and tilts her head toward it. With no pointer, the light
    // orbits and she sways on her own.
    const touchGone = this.lastTouch && performance.now() - this.lastTouch > 1500
    const target = new THREE.Vector3()
    let yaw: number, roll: number, pitch: number, body: number, rate: number
    if (this.pointer && !touchGone) {
      this.ray.setFromCamera(this.ndc, this.camera)
      if (this.ray.ray.intersectPlane(this.plane, this.hit)) target.copy(this.hit)
      else target.copy(this.lightPos)
      yaw = 0.22 * this.ndc.x
      roll = -0.16 * this.ndc.x
      pitch = -0.14 * Math.max(-1, Math.min(1, this.ndc.y - 0.55))
      body = 0.52 * this.ndc.x
      rate = 4
    } else {
      target.set(1.7 * Math.sin(0.45 * t), 0.4 + 1.1 * Math.cos(0.33 * t), 2.2)
      yaw = 0.14 * Math.sin(0.45 * t)
      roll = 0.07 * Math.sin(0.62 * t + 1)
      pitch = 0.04 * Math.sin(0.33 * t)
      body = 0.38 * Math.sin(0.28 * t)
      rate = 1.6
    }
    this.lightPos.lerp(target, ease(dt, 5))
    this.head.x += (yaw - this.head.x) * ease(dt, rate)
    this.head.y += (roll - this.head.y) * ease(dt, rate * 0.8)
    this.head.z += (pitch - this.head.z) * ease(dt, rate)
    this.bodyYaw += (body - this.bodyYaw) * ease(dt, rate * 0.5)
    u.uHead.value.copy(this.head)
    u.uBodyYaw.value = this.bodyYaw
    this.light.position.copy(this.lightPos)

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.ro.disconnect()
    this.io.disconnect()
    document.removeEventListener('visibilitychange', this.sync)
    window.removeEventListener('xay:theme', this.applyColors)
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
