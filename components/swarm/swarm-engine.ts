export type SwarmPhase = 'intro' | 'building' | 'done'
export type AgentInfo = { name: string; color: string }

type LayerKind = 'text' | 'box' | 'image'
type LayerState = 'pending' | 'building' | 'done'
type Layer = {
  el: HTMLElement
  kind: LayerKind
  top: number
  /** Document order, so parents are always built before what is inside them. */
  index: number
  /** Below the first screen: built by a squad when the visitor scrolls to it. */
  lazy: boolean
  parent: Layer | null
  section: HTMLElement | null
  state: LayerState
  /** Tag, classes and structure: layers with the same signature are copies of one component. */
  sig: string
  /** Every layer inside this one. */
  desc: Layer[]
}
type CursorMode = 'arrow' | 'ibeam' | 'cross' | 'park'
type Agent = AgentInfo & { node: HTMLDivElement; x: number; y: number; tempo: number }
type Point = { x: number; y: number }
type Box = { x: number; y: number; w: number; h: number }

export type SwarmCallbacks = {
  onPhase: (phase: SwarmPhase) => void
  onProgress: (built: number, total: number) => void
  onTouring: (on: boolean) => void
  onAgents: (agents: AgentInfo[]) => void
  /** The page tour built everything and glided back to the top. */
  onTourComplete?: () => void
}

export const COLORS = [
  '#e2e8f0',
  '#38bdf8',
  '#a78bfa',
  '#fb923c',
  '#f472b6',
  '#34d399',
  '#facc15',
  '#60a5fa',
  '#f87171',
  '#2dd4bf',
]
export const NAMES = [
  'Unit-07',
  'Nova',
  'Atlas',
  'Kite',
  'Orin',
  'Echo',
  'Vex',
  'Lyra',
  'Juno',
  'Ion',
  'Arc',
  'Zed',
  'Pax',
  'Rho',
]
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)'
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const TEXT_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'LI',
  'BLOCKQUOTE',
  'DT',
  'DD',
  'LABEL',
  'FIGCAPTION',
])
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'BR',
  'TEMPLATE',
  'SOURCE',
  'MAIN',
  'HTML',
  'BODY',
])
const MEDIA_TAGS = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE'])
/* Small boxes (chips, stat cells, buttons, small cards) are built in one pass with their content. */
const ATOM_AREA = 52000
const ATOM_HEIGHT = 200
/* How many agents a scroll squad can grow to. */
const SQUAD_MAX_DESKTOP = 6
const SQUAD_MAX_MOBILE = 3
const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  ' ',
])

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))
const rand = (min: number, max: number) => min + Math.random() * (max - min)
const translate = (x: number, y: number) =>
  `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`

export function cursorMarkup(color: string, name: string) {
  return `
<svg data-icon="arrow" width="20" height="20" viewBox="0 0 24 24" style="transform:translate(-3px,-2px)"><path d="M3 2.5 20.5 10l-7.7 2.6-3 7.9z" fill="${color}" stroke="#0b0c0f" stroke-width="1.6" stroke-linejoin="round"/></svg>
<svg data-icon="ibeam" width="14" height="22" viewBox="0 0 16 24" style="transform:translate(-7px,-11px)"><path d="M4 2.5h8M4 21.5h8M8 2.5v19" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/></svg>
<svg data-icon="cross" width="20" height="20" viewBox="0 0 22 22" style="transform:translate(-10px,-10px)"><path d="M11 3v16M3 11h16" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>
<span class="swarm-tag"><span>${name}</span><span class="swarm-task"></span></span>`
}

function tagOf(el: Element) {
  const tag = el.tagName.toLowerCase()
  return tag === 'div' || tag === 'span' ? tag : `<${tag}>`
}

function hasDirectText(el: HTMLElement) {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      return true
    }
  }
  return false
}

function isBoxy(cs: CSSStyleDeclaration) {
  const sides = ['Top', 'Right', 'Bottom', 'Left'] as const
  const bordered = sides.some(
    (s) =>
      parseFloat(cs[`border${s}Width`]) > 0 &&
      cs[`border${s}Style`] !== 'none',
  )
  const transparent =
    cs.backgroundColor === 'transparent' ||
    cs.backgroundColor === 'rgba(0, 0, 0, 0)'
  return bordered || !transparent || cs.backgroundImage !== 'none'
}

export class SwarmEngine {
  private layers: Layer[] = []
  private queue: Layer[] = []
  private active = new Set<Layer>()
  private agents: Agent[] = []
  private anims = new Set<Animation>()
  private timers = new Map<number, () => void>()
  private runId = 0
  private stopped = true
  private built = 0
  private speed = 1
  private tempo = 1
  /* On by default: after the first screen the tour scrolls down the page while squads build it. */
  private touring = false
  private tourVelocity = 0
  private busy = 0
  /* Places where the tour pauses for a moment of its own (Nevchun's file opening, say). */
  private stops: HTMLElement[] = []
  private stopsSeen = new Set<HTMLElement>()
  private tourHold = false
  private tourFrame: number | null = null
  private tourTarget = 0
  private tourCurrent = 0
  private audio: AudioContext | null = null
  private soundOn = false
  private lastBlip = 0
  /* The whole run (intro plus scroll builds) is live; timers and animations reject once false. */
  private alive = false
  private introDone = false
  private introTotal = 0
  private lazyLeft = 0
  private sections = new Map<HTMLElement, Layer[]>()
  private inView = new Set<HTMLElement>()
  private sectionIO: IntersectionObserver | null = null
  private scanQueued = false
  private ready = new Set<Layer>()
  private squad: Agent[] = []
  /** The first finished copy of each repeated component, keyed by signature. */
  private templates = new Map<string, Layer>()
  /** Idle agents waiting together in the middle of the screen, by their place in the row. */
  private parked = new Map<Agent, { slot: number; since: number; tilt: number }>()
  private parkFrame: number | null = null
  private crewSize = 0

  constructor(
    private root: HTMLElement,
    private overlay: HTMLElement,
    private cb: SwarmCallbacks,
  ) {}

  async start() {
    this.reset()
    const run = ++this.runId
    this.stopped = false
    this.touring = true
    this.cb.onTouring(true)

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })

    this.alive = true
    this.introDone = false
    this.stopsSeen.clear()
    this.tourHold = false
    this.layers = this.collect()
    const intro = this.layers.filter((l) => !l.lazy)
    this.introTotal = intro.length
    this.queue = [...intro]
    this.built = 0
    this.tempo = clamp(220 / Math.max(1, intro.length), 0.5, 1)
    for (const layer of this.layers) layer.el.setAttribute('data-swarm', 'pending')
    this.cb.onProgress(0, this.introTotal)
    this.cb.onPhase('intro')

    this.spawnAgents()
    this.bindUserScroll()
    this.watchSections()

    try {
      await this.intro()
    } catch {
      return
    }
    if (!this.isRunning(run)) return

    this.cb.onPhase('building')
    this.startTouring()
    await Promise.all(this.agents.map((agent) => this.agentLoop(agent, run)))
    if (this.isRunning(run)) this.finish()
  }

  skip() {
    if (!this.alive) return
    this.stopped = true
    this.runId++
    this.touring = false
    this.cb.onTouring(false)
    this.cancelAll()
    this.revealAll()
    this.built = this.layers.length
    this.introDone = true
    this.finish()
  }

  setSpeed(speed: number) {
    this.speed = speed
    for (const anim of this.anims) {
      if (anim.updatePlaybackRate) anim.updatePlaybackRate(speed)
      else anim.playbackRate = speed
    }
  }

  setTouring(on: boolean) {
    this.touring = on
    if (on) {
      this.tourCurrent = window.scrollY
      this.tourTarget = window.scrollY
      // Turned back on after the first screen: carry on down the page.
      if (this.introDone && this.alive && this.lazyLeft > 0 && this.tourFrame === null) this.startPageTour()
    }
    this.cb.onTouring(on)
  }

  setSound(on: boolean) {
    this.soundOn = on
    if (on && !this.audio) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      this.audio = new Ctx()
    }
    if (on) void this.audio?.resume()
    if (on) this.blip(NOTES[4])
  }

  destroy() {
    this.reset()
    this.unbindUserScroll()
    void this.audio?.close()
    this.audio = null
  }

  private isRunning(run: number) {
    return !this.stopped && run === this.runId
  }

  private reset() {
    this.stopped = true
    this.alive = false
    this.runId++
    this.cancelAll()
    this.stopTouring()
    this.unwatchSections()
    this.revealAll()
    this.overlay.replaceChildren()
    this.agents = []
    this.squad = []
    this.templates.clear()
    this.parked.clear()
    if (this.parkFrame !== null) cancelAnimationFrame(this.parkFrame)
    this.parkFrame = null
    this.busy = 0
    this.ready.clear()
    this.active.clear()
    this.queue = []
  }

  /*
   * The intro is over. The same agents stay on as the crew for the rest of the page: they wait
   * together in the middle of the screen and go to work as each section scrolls into view.
   */
  private finish() {
    this.stopped = true
    this.introDone = true
    this.stopTouring()
    const tour = this.touring && this.alive && this.lazyLeft > 0
    if (!tour) this.unbindUserScroll()
    const crew = this.agents
    this.agents = []
    if (this.lazyLeft <= 0 || !this.alive) {
      this.alive = false
      this.unwatchSections()
      this.revealAll()
      for (const agent of crew) agent.node.remove()
      this.overlay.replaceChildren()
    } else {
      this.squad = crew
      this.crewSize = crew.length
      crew.forEach((agent, i) => void this.crewLoop(agent, i))
      this.scan()
      if (tour) this.startPageTour()
    }
    if (!tour && this.touring) {
      this.touring = false
      this.cb.onTouring(false)
    }
    this.reportProgress()
    this.cb.onPhase('done')
  }

  private reportProgress() {
    if (this.introDone) this.cb.onProgress(this.built, this.layers.length)
    else this.cb.onProgress(Math.min(this.built, this.introTotal), this.introTotal)
  }

  private revealAll() {
    for (const layer of this.layers) {
      layer.state = 'done'
      layer.el.removeAttribute('data-swarm')
      layer.el.removeAttribute('data-swarm-text')
      layer.el.removeAttribute('data-swarm-atom')
    }
    this.lazyLeft = 0
  }

  private cancelAll() {
    for (const anim of this.anims) anim.cancel()
    this.anims.clear()
    for (const [id, rejectTimer] of this.timers) {
      clearTimeout(id)
      rejectTimer()
    }
    this.timers.clear()
  }

  private play(
    el: Element,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    const anim = el.animate(keyframes, { fill: 'forwards', ...options })
    anim.playbackRate = this.speed
    this.anims.add(anim)
    const cleanup = () => this.anims.delete(anim)
    anim.finished.then(cleanup, cleanup)
    return anim.finished
  }

  private wait(ms: number) {
    return new Promise<void>((resolve, reject) => {
      if (!this.alive) return reject(new Error('stopped'))
      const id = window.setTimeout(() => {
        this.timers.delete(id)
        resolve()
      }, ms / this.speed)
      this.timers.set(id, () => reject(new Error('stopped')))
    })
  }

  private rectOf(el: Element): Box {
    const r = el.getBoundingClientRect()
    const o = this.root.getBoundingClientRect()
    return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }
  }

  private collect(): Layer[] {
    const layers: Layer[] = []
    const byEl = new Map<Element, Layer>()
    const rootRect = this.root.getBoundingClientRect()
    const vw = rootRect.width
    const vh = window.innerHeight
    const sections = [...this.root.querySelectorAll<HTMLElement>('main > *, [data-swarm-root] > header')]
    this.sections.clear()

    for (const el of this.root.querySelectorAll<HTMLElement>('*')) {
      if (SKIP_TAGS.has(el.tagName)) continue
      if (el instanceof SVGElement || el.closest('svg')) continue
      if (el.closest('[data-swarm-ignore]')) continue
      if (el.parentElement?.closest('[data-swarm-text],[data-swarm-block],[data-swarm-atom]')) continue

      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      if (r.width > vw * 0.92 && r.height > vh * 0.5) continue
      const lazy = r.top > vh * 0.98

      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      // On the first screen a transparent element is mid-entrance; below it may just be waiting
      // for its own scroll reveal, so it is still built.
      if (!lazy && cs.opacity === '0') continue

      const block = el.hasAttribute('data-swarm-block')
      const kind = block ? 'image' : this.classify(el, cs)
      if (!kind) continue
      if (kind === 'text') el.setAttribute('data-swarm-text', '')
      if (kind === 'box' && r.width * r.height < ATOM_AREA && r.height < ATOM_HEIGHT) el.setAttribute('data-swarm-atom', '')

      let parent: Layer | null = null
      for (let p = el.parentElement; p && p !== this.root; p = p.parentElement) {
        const hit = byEl.get(p)
        if (hit) {
          parent = hit
          break
        }
      }
      const section = sections.find((sec) => sec.contains(el)) ?? null
      const sig = `${el.tagName}|${el.getAttribute('class') ?? ''}|${el.childElementCount}`
      const layer: Layer = { el, kind, top: r.top - rootRect.top, index: layers.length, lazy, parent, section, state: 'pending', sig, desc: [] }
      byEl.set(el, layer)
      layers.push(layer)
      if (lazy && section) {
        const list = this.sections.get(section)
        if (list) list.push(layer)
        else this.sections.set(section, [layer])
      }
    }
    for (const layer of layers) for (let p = layer.parent; p; p = p.parent) p.desc.push(layer)
    for (const layer of layers) layer.sig += `|${layer.desc.length}`
    // A lazy layer outside any section has no squad to build it: show it now.
    for (const layer of layers) if (layer.lazy && !layer.section) layer.lazy = false
    this.lazyLeft = layers.filter((l) => l.lazy).length
    return layers
  }

  private classify(el: HTMLElement, cs: CSSStyleDeclaration): LayerKind | null {
    if (MEDIA_TAGS.has(el.tagName)) return 'image'
    const boxy = isBoxy(cs)
    if (TEXT_TAGS.has(el.tagName)) {
      if (!el.textContent?.trim()) return boxy ? 'box' : null
      return boxy ? 'box' : 'text'
    }
    if (hasDirectText(el)) return boxy ? 'box' : 'text'
    return boxy ? 'box' : null
  }

  private spawnAgents() {
    const count = window.innerWidth < 768 ? SQUAD_MAX_MOBILE : SQUAD_MAX_DESKTOP
    const cx = window.innerWidth / 2
    const cy = window.scrollY + window.innerHeight / 2
    this.agents = Array.from({ length: count }, (_, i) => {
      const color = COLORS[i % COLORS.length]
      const name = NAMES[i % NAMES.length]
      const node = document.createElement('div')
      node.className = 'swarm-agent'
      node.style.setProperty('--c', color)
      node.dataset.mode = 'arrow'
      node.innerHTML = cursorMarkup(color, name)
      node.style.opacity = '0'
      const agent: Agent = { name, color, node, x: cx, y: cy, tempo: this.tempo }
      node.style.transform = translate(cx, cy)
      this.overlay.append(node)
      return agent
    })
    this.cb.onAgents(this.agents.map(({ name, color }) => ({ name, color })))
  }

  private async intro() {
    const cx = window.innerWidth / 2
    const cy = window.scrollY + window.innerHeight / 2
    const count = this.agents.length
    await this.wait(120)
    await Promise.all(
      this.agents.map(async (agent, i) => {
        await this.wait(i * 35)
        agent.node.style.opacity = '1'
        const angle = (i / count) * Math.PI * 2 + rand(-0.25, 0.25)
        const radius = rand(110, 170)
        await this.move(
          agent,
          cx + Math.cos(angle) * radius,
          cy + Math.sin(angle) * radius * 0.75,
          'arrow',
          rand(620, 780),
        )
        await this.wait(rand(60, 200))
        const drift = angle + rand(-0.6, 0.6)
        const r2 = rand(70, 130)
        await this.move(
          agent,
          cx + Math.cos(drift) * r2,
          cy + Math.sin(drift) * r2 * 0.75,
          'arrow',
          rand(420, 560),
        )
      }),
    )
  }

  private async agentLoop(agent: Agent, run: number) {
    try {
      while (this.isRunning(run)) {
        const next = this.take()
        if (next === null) break
        if (next === 'wait') {
          await this.wait(160)
          continue
        }
        this.active.add(next)
        next.state = 'building'
        const handled: Layer[] = []
        try {
          await this.work(agent, next, this.queue, false, handled)
        } catch {
          if (!this.isRunning(run)) return
        }
        this.active.delete(next)
        for (const layer of handled.length ? handled : [next]) this.markBuilt(layer)
        await this.wait(rand(60, 180) * agent.tempo)
      }
    } catch {
      // Timers reject when the run is reset or skipped.
    }
  }

  private take(): Layer | 'wait' | null {
    while (this.queue[0] && this.queue[0].state !== 'pending') this.queue.shift()
    const next = this.queue[0]
    if (!next) return null
    const anchor = this.minActiveTop()
    if (anchor !== null && next.top > anchor + window.innerHeight * 1.1) {
      return 'wait'
    }
    return this.queue.shift() ?? null
  }

  private minActiveTop() {
    let min: number | null = null
    for (const layer of this.active) {
      if (min === null || layer.top < min) min = layer.top
    }
    return min
  }

  /* An intro layer is up (a scroll layer goes through settle). */
  private markBuilt(layer: Layer) {
    if (layer.lazy) return this.settle(layer)
    if (layer.state === 'done') return
    layer.state = 'done'
    layer.el.removeAttribute('data-swarm')
    this.built++
    this.reportProgress()
    this.blip()
  }

  private async move(
    agent: Agent,
    x: number,
    y: number,
    mode: CursorMode,
    duration?: number,
  ) {
    agent.node.dataset.mode = 'arrow'
    const dx = x - agent.x
    const dy = y - agent.y
    const distance = Math.hypot(dx, dy)
    if (distance < 2) {
      this.commit(agent, x, y)
      agent.node.dataset.mode = mode
      return
    }

    const d =
      duration ?? clamp(320 + distance * 0.5, 420, 1150) * agent.tempo
    const bend = rand(-0.2, 0.2) * Math.min(distance, 520)
    const control: Point = {
      x: (agent.x + x) / 2 - (dy / distance) * bend,
      y: (agent.y + y) / 2 + (dx / distance) * bend,
    }
    const steps = 22
    const points: Point[] = []
    for (let i = 0; i <= steps; i++) {
      const t = easeInOut(i / steps)
      const u = 1 - t
      points.push({
        x: u * u * agent.x + 2 * u * t * control.x + t * t * x,
        y: u * u * agent.y + 2 * u * t * control.y + t * t * y,
      })
    }
    const frames: Keyframe[] = points.map((p, i) => {
      const prev = points[Math.max(0, i - 1)]
      const next = points[Math.min(steps, i + 1)]
      const vx = (next.x - prev.x) / 2
      const tilt = i === 0 || i === steps ? 0 : clamp(vx * 0.35, -12, 12)
      return { transform: translate(p.x, p.y), '--tilt': `${tilt.toFixed(2)}deg` }
    })

    if (distance > 60) this.trail(agent, points, d)
    await this.play(agent.node, frames, { duration: d, easing: 'linear' })
    this.commit(agent, x, y)
    agent.node.dataset.mode = mode
  }

  private trail(agent: Agent, points: Point[], duration: number) {
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('class', 'swarm-trail')
    svg.setAttribute('width', '1')
    svg.setAttribute('height', '1')
    const path = document.createElementNS(NS, 'path')
    path.setAttribute(
      'd',
      points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    )
    path.setAttribute('pathLength', '1')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', agent.color)
    path.setAttribute('stroke-width', '1.5')
    path.setAttribute('stroke-linecap', 'round')
    path.style.strokeDasharray = '0.22 1.5'
    path.style.filter = `drop-shadow(0 0 4px ${agent.color})`
    svg.append(path)
    this.overlay.prepend(svg)
    this.play(
      path,
      [
        { strokeDashoffset: 0.22, opacity: 0.55 },
        { strokeDashoffset: -1, opacity: 0.1 },
      ],
      { duration: duration * 1.08, easing: 'linear' },
    )
      .catch(() => undefined)
      .finally(() => svg.remove())
  }

  private setTask(agent: Agent, text: string) {
    const task = agent.node.querySelector('.swarm-task')
    if (task) task.textContent = text
  }

  private commit(agent: Agent, x: number, y: number) {
    agent.x = x
    agent.y = y
    agent.node.style.transform = translate(x, y)
    for (const anim of agent.node.getAnimations()) {
      this.anims.delete(anim)
      anim.cancel()
    }
  }

  private build(agent: Agent, layer: Layer) {
    const box = this.rectOf(layer.el)
    if (box.w < 1 || box.h < 1) {
      layer.el.removeAttribute('data-swarm')
      return Promise.resolve()
    }
    if (layer.kind === 'text') return this.buildText(agent, layer, box)
    return this.buildBox(agent, layer, box)
  }

  private textLines(el: HTMLElement) {
    const range = document.createRange()
    range.selectNodeContents(el)
    const elRect = el.getBoundingClientRect()
    const rects = [...range.getClientRects()]
      .filter((r) => r.width > 0.5 && r.height > 0.5)
      .sort((a, b) => a.top - b.top)
    const lines: { left: number; right: number; top: number; bottom: number }[] =
      []
    for (const r of rects) {
      const last = lines[lines.length - 1]
      if (last && r.top < last.top + (last.bottom - last.top) * 0.5) {
        last.left = Math.min(last.left, r.left)
        last.right = Math.max(last.right, r.right)
        last.bottom = Math.max(last.bottom, r.bottom)
      } else {
        lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })
      }
    }
    return lines.slice(0, 14).map((l) => ({
      left: l.left - elRect.left,
      right: l.right - elRect.left,
      top: l.top - elRect.top,
      bottom: l.bottom - elRect.top,
    }))
  }

  private async buildText(agent: Agent, layer: Layer, box: Box) {
    const { el } = layer
    let lines = this.textLines(el)
    if (lines.length === 0) {
      lines = [{ left: 0, right: box.w, top: 0, bottom: box.h }]
    }

    const sel = this.selection(box, false, agent.color)
    this.setTask(agent, tagOf(el))
    const first = lines[0]
    await this.move(
      agent,
      box.x + first.left,
      box.y + (first.top + first.bottom) / 2,
      'ibeam',
    )

    el.setAttribute('data-swarm', 'building')
    const pad = 6
    const W = box.w + pad
    const left = -pad
    const totalWidth = lines.reduce((sum, l) => sum + (l.right - l.left), 0)
    const duration = clamp(totalWidth * 1.15, 320, 2600) * agent.tempo

    const clip: Keyframe[] = []
    const cursor: Keyframe[] = []
    let progress = 0
    lines.forEach((line, i) => {
      const y0 = i === 0 ? -pad : line.top
      const y1 = i === lines.length - 1 ? box.h + pad : lines[i + 1].top
      const start = progress
      progress += (line.right - line.left) / Math.max(1, totalWidth)
      const end = i === lines.length - 1 ? 1 : progress
      const startX = line.left
      const endX = line.right + pad
      const cy = box.y + (line.top + line.bottom) / 2

      clip.push({
        offset: start,
        clipPath: `polygon(${left}px ${-pad}px, ${W}px ${-pad}px, ${W}px ${y0}px, ${startX}px ${y0}px, ${startX}px ${y1}px, ${left}px ${y1}px)`,
      })
      clip.push({
        offset: end,
        clipPath: `polygon(${left}px ${-pad}px, ${W}px ${-pad}px, ${W}px ${y0}px, ${endX}px ${y0}px, ${endX}px ${y1}px, ${left}px ${y1}px)`,
      })
      cursor.push({ offset: start, transform: translate(box.x + line.left, cy) })
      cursor.push({ offset: end, transform: translate(box.x + line.right, cy) })
    })

    await Promise.all([
      this.play(el, clip, { duration, easing: 'linear' }),
      this.play(agent.node, cursor, { duration, easing: 'linear' }),
      this.play(
        el,
        [
          { filter: 'blur(2px)', opacity: 0.6 },
          { filter: 'blur(0px)', opacity: 1 },
        ],
        { duration: Math.min(duration, 700), easing: EASE_OUT },
      ),
    ])

    const last = lines[lines.length - 1]
    this.commit(agent, box.x + last.right, box.y + (last.top + last.bottom) / 2)
    el.removeAttribute('data-swarm')
    this.clearAnimations(el)
    this.setTask(agent, '')
    void this.fadeOut(sel).catch(() => undefined)
    agent.node.dataset.mode = 'arrow'
  }

  private async buildBox(agent: Agent, layer: Layer, box: Box) {
    const { el } = layer
    const tag = layer.kind === 'image' ? 'img' : tagOf(el)
    this.setTask(agent, tag)
    await this.move(agent, box.x, box.y, 'cross')

    const sel = this.selection({ ...box, w: 0, h: 0 }, true, agent.color)
    const d = clamp((box.w + box.h) * 0.6, 420, 1100) * agent.tempo
    const easing = 'cubic-bezier(.65,0,.35,1)'
    await Promise.all([
      this.play(
        sel,
        [
          { width: '0px', height: '0px' },
          { width: `${box.w}px`, height: `${box.h}px` },
        ],
        { duration: d, easing },
      ),
      this.play(
        agent.node,
        [
          { transform: translate(box.x, box.y) },
          { transform: translate(box.x + box.w, box.y + box.h) },
        ],
        { duration: d, easing },
      ),
    ])
    sel.style.width = `${box.w}px`
    sel.style.height = `${box.h}px`
    this.clearAnimations(sel)
    this.commit(agent, box.x + box.w, box.y + box.h)

    const label = document.createElement('span')
    label.className = 'swarm-label'
    const name = document.createElement('b')
    name.textContent = tag
    label.append(name, `${Math.round(box.w)} × ${Math.round(box.h)}`)
    sel.append(label)

    void this.play(
      label,
      [
        { opacity: 0, transform: 'translate(-50%, 2px) scale(.9)' },
        { opacity: 1, transform: 'translate(-50%, 8px) scale(1)' },
      ],
      { duration: 280, easing: EASE_OUT },
    ).catch(() => undefined)

    el.setAttribute('data-swarm', 'building')
    const seen = parseFloat(getComputedStyle(el).opacity)
    const opacity = String(seen < 0.05 ? 1 : seen)
    const reveal =
      layer.kind === 'image'
        ? [
            { clipPath: 'inset(0 0 100% 0)', filter: 'blur(14px) saturate(0)' },
            { clipPath: 'inset(0 0 0% 0)', filter: 'blur(0px) saturate(1)' },
          ]
        : [
            { opacity: 0, filter: 'blur(6px)' },
            { opacity, filter: 'blur(0px)' },
          ]
    await this.play(el, reveal, {
      duration: (layer.kind === 'image' ? 1100 : 560) * agent.tempo,
      easing: EASE_OUT,
    })
    el.removeAttribute('data-swarm')
    this.clearAnimations(el)

    this.setTask(agent, '')
    agent.node.dataset.mode = 'arrow'
    await this.wait(220 * agent.tempo)
    void this.fadeOut(sel).catch(() => undefined)
  }

  private clearAnimations(el: Element) {
    for (const anim of el.getAnimations()) {
      if (anim instanceof CSSAnimation || anim instanceof CSSTransition) continue
      this.anims.delete(anim)
      anim.cancel()
    }
  }

  private selection(box: Box, handles: boolean, color: string) {
    const sel = document.createElement('div')
    sel.className = handles ? 'swarm-sel' : 'swarm-sel swarm-sel-text'
    sel.style.setProperty('--c', color)
    sel.style.left = `${box.x}px`
    sel.style.top = `${box.y}px`
    sel.style.width = `${box.w}px`
    sel.style.height = `${box.h}px`
    if (handles) {
      for (const pos of ['tl', 'tr', 'bl', 'br']) {
        const handle = document.createElement('span')
        handle.className = 'swarm-handle'
        handle.dataset.pos = pos
        sel.append(handle)
      }
    }
    this.overlay.append(sel)
    void this.play(sel, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 200,
      easing: 'ease-out',
    }).catch(() => undefined)
    return sel
  }

  private async fadeOut(el: HTMLElement) {
    try {
      await this.play(el, [{ opacity: 1 }, { opacity: 0 }], {
        duration: 420,
        easing: 'cubic-bezier(.4,0,.2,1)',
      })
    } finally {
      el.remove()
    }
  }

  /* ---------- The crew: everything below the first screen ---------- */

  private watchSections() {
    this.unwatchSections()
    if (this.lazyLeft <= 0) return
    this.sectionIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const sec = e.target as HTMLElement
          if (e.isIntersecting) this.inView.add(sec)
          else this.inView.delete(sec)
        }
        this.scan()
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    for (const sec of this.sections.keys()) this.sectionIO.observe(sec)
    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('resize', this.onScroll, { passive: true })
  }

  private unwatchSections() {
    this.sectionIO?.disconnect()
    this.sectionIO = null
    this.inView.clear()
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('resize', this.onScroll)
  }

  private onScroll = () => {
    if (this.scanQueued) return
    this.scanQueued = true
    window.setTimeout(() => {
      this.scanQueued = false
      this.scan()
    }, 120)
  }

  /* Queue every pending layer of the sections on screen that has come into view. */
  private scan() {
    if (!this.alive || this.lazyLeft <= 0) return
    const vh = window.innerHeight
    for (const sec of this.inView) {
      const list = this.sections.get(sec)
      if (!list) continue
      for (const layer of list) {
        if (layer.state !== 'pending' || this.ready.has(layer)) continue
        const r = layer.el.getBoundingClientRect()
        if (r.width < 1 || r.height < 1) {
          // Hidden at this size (a breakpoint-only element): nothing to build.
          this.settle(layer)
          continue
        }
        if (r.top < vh * 0.94 && r.bottom > -40) this.ready.add(layer)
      }
    }
  }

  private rootTop() {
    return this.root.getBoundingClientRect().top + window.scrollY
  }

  /*
   * Builds one layer and records in `out` every layer it puts up. A component that repeats on the
   * page (same tag, classes and structure) is built once, in full, and its copies are pasted from
   * it rather than drawn again, like a designer duplicating a finished card. With `group`, plain
   * neighbours are selected and built together when the backlog is long.
   */
  private async work(agent: Agent, layer: Layer, pool: Iterable<Layer>, group: boolean, out: Layer[]) {
    out.push(layer)
    if (layer.kind === 'box') {
      const template = this.templates.get(layer.sig)
      const copies = this.claimCopies(layer, pool, out)
      if (template && template !== layer) {
        this.claimInside(layer, out)
        await this.paste(agent, template, [layer, ...copies])
        return
      }
      if (copies.length) {
        const inside = this.claimInside(layer, out)
        if (inside.length) await this.buildGroup(agent, [layer, ...inside], tagOf(layer.el))
        else await this.build(agent, layer)
        this.templates.set(layer.sig, layer)
        await this.paste(agent, layer, copies)
        return
      }
    }
    const siblings = group ? this.takeSiblings(layer) : []
    out.push(...siblings)
    if (siblings.length) await this.buildGroup(agent, [layer, ...siblings])
    else await this.build(agent, layer)
    if (layer.kind === 'box' && !this.templates.has(layer.sig)) this.templates.set(layer.sig, layer)
  }

  /* Pending copies of a component that can go up now: on screen, with their container started. */
  private claimCopies(first: Layer, pool: Iterable<Layer>, out: Layer[]) {
    const copies: Layer[] = []
    const vh = window.innerHeight
    for (const layer of pool) {
      if (copies.length >= 12) break
      if (layer === first || layer.state !== 'pending' || layer.sig !== first.sig) continue
      if (first.desc.includes(layer) || layer.desc.includes(first)) continue
      let up = layer.parent
      while (up && up.state === 'done') up = up.parent
      if (up && up.state === 'pending') continue
      const r = layer.el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1 || r.top > vh * 0.96 || r.bottom < 0) continue
      layer.state = 'building'
      this.ready.delete(layer)
      copies.push(layer)
      out.push(layer)
      this.claimInside(layer, out)
    }
    return copies
  }

  /* Everything still pending inside a layer, claimed so it goes up with it. */
  private claimInside(layer: Layer, out: Layer[]) {
    const inside = layer.desc.filter((d) => d.state === 'pending')
    for (const d of inside) {
      d.state = 'building'
      this.ready.delete(d)
    }
    out.push(...inside)
    return inside
  }

  /* Paste a finished component: a ghost of it lands on each spot, then the copy appears. */
  private async paste(agent: Agent, source: Layer, targets: Layer[]) {
    const from = this.rectOf(source.el)
    const sr = source.el.getBoundingClientRect()
    const sourceInView = from.w >= 1 && sr.bottom > 0 && sr.top < window.innerHeight
    const pace = Math.max(0.6, agent.tempo)
    this.setTask(agent, targets.length > 1 ? `paste ×${targets.length}` : 'paste')
    if (sourceInView) {
      await this.move(agent, from.x + Math.min(from.w / 2, 40), from.y + Math.min(from.h / 2, 24), 'arrow', 360 * pace)
    }
    const shown: Promise<void>[] = []
    for (const target of targets) {
      const to = this.rectOf(target.el)
      if (to.w < 1 || to.h < 1) {
        shown.push(this.appear(target))
        continue
      }
      const x = to.x + Math.min(to.w / 2, 40)
      const y = to.y + Math.min(to.h / 2, 24)
      const dist = Math.hypot(x - agent.x, y - agent.y)
      await this.move(agent, x, y, 'arrow', clamp(160 + dist * 0.3, 200, 520) * pace)
      const start = sourceInView ? from : { x: to.x + 10, y: to.y + 10, w: to.w, h: to.h }
      shown.push(this.ghost(agent.color, start, to).then(() => this.appear(target)))
    }
    await Promise.all(shown)
    this.setTask(agent, '')
  }

  private async ghost(color: string, from: Box, to: Box) {
    const sel = this.selection(from, false, color)
    const at = (b: Box) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
    try {
      await this.play(sel, [{ ...at(from), opacity: 0.4 }, { ...at(to), opacity: 1 }], { duration: 320, easing: EASE_OUT })
      Object.assign(sel.style, at(to))
      this.clearAnimations(sel)
    } finally {
      void this.fadeOut(sel).catch(() => undefined)
    }
  }

  /* A pasted copy and everything inside it fade in together. */
  private async appear(target: Layer) {
    const layers = [target, ...target.desc.filter((d) => d.state === 'building')]
    await Promise.all(
      layers.map(async ({ el }) => {
        el.setAttribute('data-swarm', 'building')
        const seen = parseFloat(getComputedStyle(el).opacity)
        const opacity = String(seen < 0.05 ? 1 : seen)
        try {
          await this.play(el, [{ opacity: 0, filter: 'blur(4px)' }, { opacity, filter: 'blur(0px)' }], {
            duration: 360,
            easing: EASE_OUT,
          })
        } finally {
          el.removeAttribute('data-swarm')
          this.clearAnimations(el)
        }
      }),
    )
  }

  /* One crew member after the intro: builds what is in view and waits in the middle when idle. */
  private async crewLoop(agent: Agent, slot: number) {
    try {
      while (this.alive && this.lazyLeft > 0) {
        const next = this.takeReady()
        if (!next) {
          this.park(agent, slot)
          await this.wait(150)
          continue
        }
        this.unpark(agent)
        // A long backlog speeds every agent up, so nothing on screen waits long.
        // On the tour the page keeps moving, so the crew works a little quicker.
        const top = this.touring ? 0.3 : 0.4
        agent.tempo = clamp(top - this.ready.size * 0.01, 0.16, top)
        next.state = 'building'
        const handled: Layer[] = []
        this.busy++
        try {
          await this.work(agent, next, [...this.ready].sort((a, b) => a.index - b.index), true, handled)
        } catch {
          if (!this.alive) return
        } finally {
          this.busy = Math.max(0, this.busy - 1)
        }
        for (const layer of handled) this.settle(layer)
        await this.wait(rand(40, 120) * agent.tempo)
      }
      // The page is built. Stay through the end of the tour, then leave together.
      this.park(agent, slot)
      while (this.alive && this.tourFrame !== null) await this.wait(200)
      await this.wait(300 + slot * 60)
      this.unpark(agent)
      await this.play(
        agent.node,
        [
          { transform: translate(agent.x, agent.y), opacity: 1 },
          { transform: translate(agent.x, agent.y - 50), opacity: 0 },
        ],
        { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' },
      )
    } catch {
      // The run was reset or skipped.
    } finally {
      this.unpark(agent)
      agent.node.remove()
      this.squad = this.squad.filter((m) => m !== agent)
      if (!this.squad.length && this.lazyLeft <= 0) this.alive = false
    }
  }

  private park(agent: Agent, slot: number) {
    if (this.parked.has(agent)) return
    this.setTask(agent, '')
    agent.node.dataset.mode = 'park'
    this.parked.set(agent, { slot, since: performance.now(), tilt: 0 })
    if (this.parkFrame === null) this.parkFrame = requestAnimationFrame(this.parkTick)
  }

  private unpark(agent: Agent) {
    if (!this.parked.delete(agent)) return
    agent.node.style.opacity = '1'
    agent.node.style.removeProperty('--tilt')
    agent.node.dataset.mode = 'arrow'
  }

  /*
   * Idle agents gather in a small ring in the middle of the screen, tips pointing out, turning
   * slowly, and follow the screen as the page scrolls: the crew never vanishes between sections,
   * and a ring this size covers almost nothing. Name tags hide while they wait, and after a few
   * seconds the ring dims so the page reads clearly.
   */
  private parkTick = (t: number) => {
    if (!this.parked.size) {
      this.parkFrame = null
      return
    }
    this.parkFrame = requestAnimationFrame(this.parkTick)
    const vw = window.innerWidth
    const cx = vw / 2
    const cy = window.scrollY - this.rootTop() + window.innerHeight * 0.5
    const radius = (vw < 768 ? 20 : 26) + Math.sin(t / 1400) * 2
    const spin = t / 4200
    for (const [agent, spot] of this.parked) {
      const angle = (spot.slot / this.crewSize) * Math.PI * 2 + spin
      const tx = cx + Math.cos(angle) * radius
      const ty = cy + Math.sin(angle) * radius
      agent.x += (tx - agent.x) * 0.1
      agent.y += (ty - agent.y) * 0.1
      // The arrow's tip points up-left at rest; turn it to face away from the centre.
      const want = (angle * 180) / Math.PI + 135
      spot.tilt += (((want - spot.tilt + 540) % 360) - 180) * 0.1
      agent.node.style.transform = translate(agent.x, agent.y)
      agent.node.style.setProperty('--tilt', `${spot.tilt.toFixed(1)}deg`)
      agent.node.style.opacity = t - spot.since > 2600 ? '0.55' : '1'
    }
  }

  /* Next layer in document order whose parent is already up, nearest to the screen first. */
  private takeReady(): Layer | null {
    let best: Layer | null = null
    for (const layer of this.ready) {
      if (layer.state !== 'pending') {
        this.ready.delete(layer)
        continue
      }
      let up = layer.parent
      while (up && up.state === 'done') up = up.parent
      if (up && up.state === 'pending') {
        // Its container has not been queued yet (it starts above the fold line): queue it first.
        if (up.lazy) this.ready.add(up)
        else this.settle(up)
        continue
      }
      if (up && up.state === 'building') continue
      if (!best || layer.index < best.index) best = layer
    }
    if (best) this.ready.delete(best)
    return best
  }

  /* With a long backlog an agent selects several neighbours at once, like a multi-select. */
  private takeSiblings(first: Layer): Layer[] {
    const size = this.ready.size
    if (size < 6) return []
    const max = Math.min(6, Math.floor(size / 3))
    const out: Layer[] = []
    for (const layer of [...this.ready].sort((a, b) => a.index - b.index)) {
      if (out.length >= max) break
      if (layer.state !== 'pending' || layer.parent !== first.parent) continue
      if (layer.parent && layer.parent.state === 'pending') continue
      // Only what sits close to the first one, so the selection stays a tidy block.
      if (Math.abs(layer.el.getBoundingClientRect().top - first.el.getBoundingClientRect().top) > window.innerHeight * 0.45) continue
      layer.state = 'building'
      this.ready.delete(layer)
      out.push(layer)
    }
    return out
  }

  private async buildGroup(agent: Agent, layers: Layer[], title = `${layers.length} layers`) {
    const boxes = layers.map((l) => this.rectOf(l.el)).filter((b) => b.w >= 1 && b.h >= 1)
    if (!boxes.length) return
    const x0 = Math.min(...boxes.map((b) => b.x))
    const y0 = Math.min(...boxes.map((b) => b.y))
    const x1 = Math.max(...boxes.map((b) => b.x + b.w))
    const y1 = Math.max(...boxes.map((b) => b.y + b.h))
    const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    this.setTask(agent, title)
    await this.move(agent, box.x, box.y, 'cross')

    const sel = this.selection({ ...box, w: 0, h: 0 }, true, agent.color)
    const d = clamp((box.w + box.h) * 0.5, 360, 900) * agent.tempo
    const easing = 'cubic-bezier(.65,0,.35,1)'
    await Promise.all([
      this.play(sel, [{ width: '0px', height: '0px' }, { width: `${box.w}px`, height: `${box.h}px` }], { duration: d, easing }),
      this.play(agent.node, [{ transform: translate(box.x, box.y) }, { transform: translate(box.x + box.w, box.y + box.h) }], { duration: d, easing }),
    ])
    sel.style.width = `${box.w}px`
    sel.style.height = `${box.h}px`
    this.clearAnimations(sel)
    this.commit(agent, box.x + box.w, box.y + box.h)
    const label = document.createElement('span')
    label.className = 'swarm-label'
    const name = document.createElement('b')
    name.textContent = title
    label.append(name, `${Math.round(box.w)} × ${Math.round(box.h)}`)
    sel.append(label)

    // Each piece materialises in reading order inside the selection.
    const step = 70 * agent.tempo * 2
    await Promise.all(
      layers.map(async (layer, i) => {
        const el = layer.el
        el.setAttribute('data-swarm', 'building')
        const seen = parseFloat(getComputedStyle(el).opacity)
        const opacity = String(seen < 0.05 ? 1 : seen)
        await this.play(
          el,
          [
            { opacity: 0, filter: 'blur(6px)' },
            { opacity, filter: 'blur(0px)' },
          ],
          { duration: 520 * Math.max(0.6, agent.tempo * 1.6), delay: i * step, easing: EASE_OUT, fill: 'both' },
        )
        el.removeAttribute('data-swarm')
        this.clearAnimations(el)
      }),
    )
    this.setTask(agent, '')
    agent.node.dataset.mode = 'arrow'
    void this.fadeOut(sel).catch(() => undefined)
  }

  private settle(layer: Layer) {
    if (layer.state === 'done') return
    const wasLazy = layer.lazy
    layer.state = 'done'
    this.ready.delete(layer)
    layer.el.removeAttribute('data-swarm')
    layer.el.removeAttribute('data-swarm-atom')
    if (wasLazy) {
      this.lazyLeft--
      this.built++
      this.reportProgress()
      this.blip()
    }
    if (this.lazyLeft <= 0 && this.introDone) {
      // Everything is built: stand down.
      this.unwatchSections()
      this.reportProgress()
      window.setTimeout(() => {
        if (this.lazyLeft <= 0 && this.introDone && this.squad.length === 0) this.alive = false
      }, 1500)
    }
  }

  private startTouring() {
    this.stopTouring()
    this.tourCurrent = window.scrollY
    this.tourTarget = window.scrollY
    const tick = () => {
      this.tourFrame = requestAnimationFrame(tick)
      if (!this.touring) return
      const top = this.minActiveTop()
      if (top !== null) {
        const rootTop = this.root.getBoundingClientRect().top + window.scrollY
        const max = document.documentElement.scrollHeight - window.innerHeight
        const target = clamp(rootTop + top - window.innerHeight * 0.3, 0, max)
        if (target > this.tourTarget) this.tourTarget = target
      }
      const diff = this.tourTarget - this.tourCurrent
      if (Math.abs(diff) < 0.5) return
      this.tourCurrent += diff * Math.min(0.12, 0.035 * this.speed)
      window.scrollTo({ top: this.tourCurrent, behavior: 'instant' as ScrollBehavior })
    }
    this.tourFrame = requestAnimationFrame(tick)
  }

  /*
   * The page tour: after the first screen, scroll down on our own at a reading pace. It eases off
   * while the squads have work in view and stops for them when the backlog grows, so the page is
   * never scrolled past something half built. Any wheel, touch or scroll key hands control back.
   */
  private startPageTour() {
    this.stopTouring()
    this.bindUserScroll()
    this.tourCurrent = window.scrollY
    this.tourVelocity = 0
    this.tourHold = false
    this.stops = [...this.root.querySelectorAll<HTMLElement>('[data-tour-stop]')]
    let last = 0
    let settledAt = 0
    const tick = (t: number) => {
      this.tourFrame = requestAnimationFrame(tick)
      const dt = last ? Math.min(50, t - last) : 16
      last = t
      if (!this.touring || !this.alive) {
        this.endPageTour(false)
        return
      }
      // Moved by the scrollbar or a link: continue from there.
      if (Math.abs(window.scrollY - this.tourCurrent) > 3) this.tourCurrent = window.scrollY
      if (this.tourHold) {
        this.tourVelocity = 0
        return
      }
      const stopPace = this.approachStops()
      if (stopPace === null) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      const backlog = this.ready.size + this.busy
      const atEnd = this.tourCurrent >= max - 1
      if (this.lazyLeft <= 0 || (atEnd && backlog === 0)) {
        if (!settledAt) settledAt = t
        // Let the last pieces land before the tour ends.
        if (t - settledAt > 700) this.endPageTour(true)
        return
      }
      settledAt = 0
      // Never scroll unbuilt work off the top: hold while a queued piece nears the top edge.
      let nearTop = false
      for (const layer of this.ready) {
        if (layer.el.getBoundingClientRect().top < window.innerHeight * 0.18) {
          nearTop = true
          break
        }
      }
      const pace = 0.3 * this.speed // px per ms at full pace
      const want = (nearTop ? 0 : backlog <= 5 ? pace : backlog <= 12 ? pace * 0.4 : 0) * stopPace
      this.tourVelocity += (want - this.tourVelocity) * Math.min(1, dt / 260)
      if (this.tourVelocity < 0.004 || atEnd) return
      this.tourCurrent = Math.min(max, this.tourCurrent + this.tourVelocity * dt)
      window.scrollTo({ top: this.tourCurrent, behavior: 'instant' as ScrollBehavior })
    }
    this.tourFrame = requestAnimationFrame(tick)
  }

  /*
   * Eases the tour into the next stop and holds there: the stop gets a `portfolio:tour-stop` event with
   * a `done` callback and the tour waits for it (12s at most). Returns the pace factor for this
   * frame, or null when the tour just paused.
   */
  private approachStops(): number | null {
    const vh = window.innerHeight
    let pace = 1
    for (const stop of this.stops) {
      if (this.stopsSeen.has(stop)) continue
      const r = stop.getBoundingClientRect()
      if (r.height < 1 || r.bottom < 0) {
        // Hidden at this size, or already passed (the visitor jumped ahead).
        this.stopsSeen.add(stop)
        continue
      }
      const dist = r.top - Math.max(16, (vh - r.height) / 2)
      if (dist > 320) continue
      if (dist > 0) {
        pace = Math.min(pace, Math.max(0.1, dist / 320))
        continue
      }
      // Arrived. Wait for the squad to finish building it before the show starts.
      if (stop.matches('[data-swarm]') || stop.querySelector('[data-swarm]')) return 0
      this.holdAt(stop)
      return null
    }
    return pace
  }

  private holdAt(stop: HTMLElement) {
    this.stopsSeen.add(stop)
    this.tourHold = true
    this.tourVelocity = 0
    let finished = false
    const done = (takeOver?: boolean) => {
      if (finished) return
      finished = true
      clearTimeout(safety)
      this.tourHold = false
      if (takeOver && this.touring) this.setTouring(false)
    }
    const safety = window.setTimeout(() => done(), 12000)
    stop.dispatchEvent(new CustomEvent('portfolio:tour-stop', { detail: { done } }))
  }

  private endPageTour(complete: boolean) {
    this.tourHold = false
    this.stopTouring()
    this.unbindUserScroll()
    if (this.touring) {
      this.touring = false
      this.cb.onTouring(false)
    }
    // The whole page is built: glide back to the top, where the visit starts, then the finale.
    if (!complete) return
    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      const t0 = performance.now()
      const arrived = () => {
        if (window.scrollY > 4 && performance.now() - t0 < 3500) {
          requestAnimationFrame(arrived)
          return
        }
        window.setTimeout(() => this.cb.onTourComplete?.(), 350)
      }
      requestAnimationFrame(arrived)
    }, 500)
  }

  private stopTouring() {
    if (this.tourFrame !== null) cancelAnimationFrame(this.tourFrame)
    this.tourFrame = null
  }

  private handleUserScroll = (event: Event) => {
    if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return
    // A tap on the dock (Touring, Show all) is not the visitor taking over the scroll. Without
    // this, tapping Touring to pause would stop the tour on touchstart and restart it on click.
    if (event.target instanceof Element && event.target.closest('[data-swarm-dock]')) return
    if (this.touring) this.setTouring(false)
  }

  private bindUserScroll() {
    window.addEventListener('wheel', this.handleUserScroll, { passive: true })
    window.addEventListener('touchstart', this.handleUserScroll, { passive: true })
    window.addEventListener('keydown', this.handleUserScroll)
  }

  private unbindUserScroll() {
    window.removeEventListener('wheel', this.handleUserScroll)
    window.removeEventListener('touchstart', this.handleUserScroll)
    window.removeEventListener('keydown', this.handleUserScroll)
  }

  private blip(frequency?: number) {
    if (!this.soundOn || !this.audio) return
    const now = performance.now()
    if (now - this.lastBlip < 70) return
    this.lastBlip = now
    const ctx = this.audio
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value =
      frequency ?? NOTES[Math.floor(Math.random() * NOTES.length)]
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.03, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.24)
  }
}
