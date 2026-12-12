'use client'

/**
 * Dart — Paper Plane Send Button, a free piece by Code and Chill.
 * Full version: https://codeandchill.store/components/dart
 *
 * Adapted for this site:
 * - The paper, tick, wake and glow take the site's theme colour instead of fixed ivory and gold,
 *   and the type is the site font.
 * - `manual` mode for forms: the button is a submit button, nothing flies until the parent calls
 *   `play()` (after validation), and the seat waits for `settle(ok)` before saying "Sent".
 *   On failure the verdict is skipped and the button drops straight back. `onDone(ok)` fires at the end.
 * - Sized for a form footer (52px tall) with room for a two-word label.
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'

export type DartState = 'idle' | 'waiting' | 'folding' | 'sent' | 'resetting'

export type DartHandle = {
  /** Start the fold and throw. */
  play: () => void
  /** Report the outcome of the send; the seat waits for it before showing the verdict. */
  settle: (ok: boolean) => void
}

export interface DartSendButtonProps {
  label?: string
  ariaLabel?: string
  sentLabel?: string
  /** Shown in the empty seat while waiting for `settle`. */
  sendingLabel?: string
  holdMs?: number
  /** Form mode: a submit button driven through the ref. */
  manual?: boolean
  /** Called on press (non-manual mode). */
  onSend?: () => void
  /** Called when the button is back in its seat, with the settled outcome. */
  onDone?: (ok: boolean) => void
  className?: string
  ref?: React.Ref<DartHandle>
}

/* ---- the sheet: everything in button widths, x right, y down, origin at the centre ---- */
const D = Math.PI / 180
const A = 134 / 334
const RAD = 20 / 334
const h = A / 2
const SPLAY = 13.5 * D
const CXo = 2 * h * Math.tan(SPLAY)
const A1 = 90 * D
const TH_MID = 52.95 * D
const TH_END = 83.1 * D
const TY_END = 28.1 * D
const TX_END = -40.0 * D
const TZ_END = 104.2 * D
const TURN_DX = -0.1658
const TURN_DY = 0.0783
const NOSE0 = 28.46 * D

/* ---- the timeline, in ms from the press ---- */
type Span = readonly [number, number]
const T_FOLD: Span = [0, 100]
const T_CREASE: Span = [183, 533]
const T_TURN: Span = [383, 650]
const T_DRAW: Span = [650, 833]
const T_THROW: Span = [833, 1100]
const T_FADE: Span = [1017, 1100]
const T_SENT = 1283
const T_WORD: Span = [1283, 1383]
const T_TICK: Span = [1383, 1533]
const T_REST = 1533
const BACK_GAP = 67
const BACK_LEN = 183

const DRAW_X = -0.3545
const DRAW_Y = 0.2739 * A
const V_X = 7.918
const V_Y = -2.954
const ACC_Y = -7.032 * 2
const REL_X = -0.4341
const REL_Y = 0.2836 * A
const WAKE_LAG = 0.095
const WAKE_SEP = 0.105

type Ease = (t: number) => number
function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  return (t) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let u = t
    for (let i = 0; i < 8; i++) {
      const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t
      const d = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2)
      if (Math.abs(d) < 1e-6) break
      u = Math.min(1, Math.max(0, u - x / d))
    }
    const y = 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3
    return Math.min(1, Math.max(0, y))
  }
}
const easeFold = bezier(0, 0.197, 0, 0.582)
const easeCrease = bezier(0, 0.108, 0.369, 1.051)
const easeTurn = bezier(1, 1.059, 0.988, 0.55)
const easeDrawX = bezier(0.725, 0.681, 0.969, 0.997)
const easeDrawY = bezier(0.15, 0.24, 0.603, 0.838)
const easeOut = bezier(0.22, 1, 0.36, 1)
const span = ([a, b]: Span, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

interface V {
  x: number
  y: number
  z: number
}
const vec = (x: number, y: number, z = 0): V => ({ x, y, z })
const sub = (a: V, b: V) => vec(a.x - b.x, a.y - b.y, a.z - b.z)
const add = (a: V, b: V) => vec(a.x + b.x, a.y + b.y, a.z + b.z)
const mul = (a: V, s: number) => vec(a.x * s, a.y * s, a.z * s)
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: V, b: V) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
const unit = (a: V) => mul(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1))
function rotAxis(p: V, o: V, u: V, ang: number) {
  const d = sub(p, o)
  const c = Math.cos(ang)
  const s = Math.sin(ang)
  return add(o, add(add(mul(d, c), mul(cross(u, d), s)), mul(u, dot(u, d) * (1 - c))))
}
const rotZ = (p: V, a: number) => vec(p.x * Math.cos(a) - p.y * Math.sin(a), p.x * Math.sin(a) + p.y * Math.cos(a), p.z)
const rotX = (p: V, a: number) => vec(p.x, p.y * Math.cos(a) - p.z * Math.sin(a), p.y * Math.sin(a) + p.z * Math.cos(a))
const rotY = (p: V, a: number) => vec(p.x * Math.cos(a) + p.z * Math.sin(a), p.y, -p.x * Math.sin(a) + p.z * Math.cos(a))

const LIGHT = unit(vec(-0.4, -0.62, -0.68))

interface Pose {
  a1: number
  th: number
  ty: number
  tx: number
  tz: number
  ins: number
  x: number
  y: number
  nose: number
  flap: number
  fade: number
}
interface Facet {
  flap: boolean
  pts: V[]
}

function facets({ a1, th, ty, tx, tz, ins }: Pose): Facet[] {
  const N = vec(0, -h + ins)
  const TL = vec(-0.5 + ins, -h + ins)
  const TR = vec(0.5 - ins, -h + ins)
  const BL = vec(-0.5 + ins, h - ins)
  const BR = vec(0.5 - ins, h - ins)
  const CL = vec(CXo, h - ins)
  const CR = vec(-CXo, h - ins)
  const uL = unit(sub(BL, N))
  const uR = unit(sub(BR, N))
  const wL = unit(sub(CL, N))
  const wR = unit(sub(CR, N))
  const TLf = rotAxis(TL, N, uL, -a1)
  const TRf = rotAxis(TR, N, uR, a1)
  const L = (p: V) => rotAxis(p, N, wL, -th)
  const Rt = (p: V) => rotAxis(p, N, wR, th)
  const att = (p: V) => rotZ(rotX(rotY(p, ty), tx), tz)
  const mk = (fn: (p: V) => V, pts: V[]) => pts.map((p) => att(fn(p)))
  return [
    { flap: true, pts: mk(L, [N, TLf, BL]) },
    { flap: true, pts: mk(Rt, [N, BR, TRf]) },
    { flap: false, pts: mk(L, [N, BL, CL]) },
    { flap: false, pts: mk(Rt, [N, CR, BR]) },
  ]
}

function sample(t: number): Pose {
  const a1 = easeFold(span(T_FOLD, t)) * A1
  const ins = RAD * (1 - Math.min(1, a1 / (32 * D)))
  const kCrease = easeCrease(span(T_CREASE, t))
  const kTurn = easeTurn(span(T_TURN, t))
  const th = TH_MID * kCrease + (TH_END - TH_MID) * kTurn
  let x = TURN_DX * kTurn
  let y = TURN_DY * kTurn
  let nose = NOSE0
  if (t >= T_DRAW[0]) {
    const k = span(T_DRAW, t)
    x = TURN_DX + DRAW_X * easeDrawX(k)
    y = TURN_DY + DRAW_Y * easeDrawY(k)
    nose = NOSE0 + (20.7 * D - NOSE0) * k
  }
  if (t >= T_THROW[0]) {
    const s = (t - T_THROW[0]) / 1000
    x = REL_X + V_X * s
    y = REL_Y + V_Y * s + 0.5 * ACC_Y * s * s
    nose = Math.atan2(-(V_Y + ACC_Y * s), V_X)
  }
  return {
    a1,
    th,
    ins,
    x,
    y,
    nose,
    ty: TY_END * kTurn,
    tx: TX_END * kTurn,
    tz: TZ_END * kTurn,
    flap: 1 - Math.min(1, th / (20 * D)),
    fade: 1 - span(T_FADE, t),
  }
}

function wakePath(t: number, side: 1 | -1) {
  if (t < T_THROW[0]) return ''
  const pts: string[] = []
  for (let i = 0; i <= 10; i++) {
    const s = (t - T_THROW[0]) / 1000 - WAKE_LAG * (i / 10)
    if (s < 0) break
    const x = REL_X + V_X * s
    const y = REL_Y + V_Y * s + 0.5 * ACC_Y * s * s
    const a = Math.atan2(-(V_Y + ACC_Y * s), V_X)
    const px = x - Math.sin(a) * WAKE_SEP * side - Math.cos(a) * 0.16
    const py = y - Math.cos(a) * WAKE_SEP * side + Math.sin(a) * 0.16
    pts.push(`${px.toFixed(4)} ${py.toFixed(4)}`)
  }
  return pts.length < 3 ? '' : `M${pts.join('L')}`
}

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const STYLES = `
.dt-root{
  --u:52px; --w:calc(var(--u) / .40120); --r:calc(var(--w) * .0599);
  --dt-paper-lit:color-mix(in oklch,#fffdf8 90%,var(--primary));
  --dt-paper:color-mix(in oklch,#f2eee6 82%,var(--primary));
  --dt-paper-low:color-mix(in oklch,#e6e1d6 80%,var(--primary));
  --dt-paper-dim:color-mix(in oklch,#a8a296 78%,var(--primary));
  --dt-ink:#141310; --dt-text:var(--foreground); --dt-accent:var(--primary);
  --dt-wake:color-mix(in oklch,var(--primary) 60%,transparent);
  --dt-drop:0 1px 2px rgb(0 0 0/.5),0 12px 26px -10px rgb(0 0 0/.78),0 0 44px -16px color-mix(in oklch,var(--primary) 55%,transparent);
  --dt-drop-hi:0 1px 2px rgb(0 0 0/.5),0 16px 34px -10px rgb(0 0 0/.8),0 0 60px -12px color-mix(in oklch,var(--primary) 80%,transparent);
  --dt-ease-soft:cubic-bezier(.4,0,.2,1);
  position:relative; display:flex; flex-direction:column; align-items:center; font-family:inherit;
}
.dt-seat{ position:relative; width:var(--w); height:var(--u); }
.dt-btn{
  position:absolute; inset:0; display:grid; place-items:center; margin:0; padding:0; border:0;
  border-radius:var(--r); cursor:pointer; font:inherit; color:var(--dt-ink);
  -webkit-tap-highlight-color:transparent;
  background:linear-gradient(180deg,var(--dt-paper-lit) 0%,var(--dt-paper) 52%,var(--dt-paper-low) 100%);
  box-shadow:0 1px 0 0 rgb(255 255 255/.85) inset,0 -1px 0 0 rgb(22 19 14/.07) inset,var(--dt-drop);
  transition:box-shadow .26s var(--dt-ease-soft),transform .16s var(--dt-ease-soft);
}
.dt-btn:disabled{ cursor:default; }
@media (hover:hover){
  .dt-root[data-state="idle"] .dt-btn:hover{
    box-shadow:0 1px 0 0 rgb(255 255 255/.95) inset,0 -1px 0 0 rgb(22 19 14/.07) inset,var(--dt-drop-hi);
  }
}
.dt-root[data-state="idle"] .dt-btn:active{ transform:translateY(1px) scale(.985); }
.dt-btn:focus-visible{ outline:2px solid var(--dt-accent); outline-offset:4px; }
.dt-label{ font-weight:600; font-size:calc(var(--u) * .3); letter-spacing:-.01em; color:var(--dt-ink);
  white-space:nowrap; transition:opacity .1s linear; }
.dt-root[data-state="waiting"] .dt-btn{ cursor:progress; opacity:.75; }
.dt-root[data-state="folding"] .dt-btn,.dt-root[data-state="sent"] .dt-btn{ opacity:0; pointer-events:none; transition:none; }
.dt-root:is([data-state="folding"],[data-state="sent"],[data-state="resetting"]) .dt-label{ opacity:0; }
.dt-root[data-state="resetting"] .dt-btn{
  opacity:var(--btn-in,1); transform:translateY(calc(var(--drop,0) * var(--u))); transition:none;
}
.dt-air{
  position:absolute; left:calc(50% - 1.5 * var(--w)); top:calc(50% - 1.9 * var(--w));
  width:calc(4.2 * var(--w)); height:calc(2.9 * var(--w));
  overflow:visible; pointer-events:none; opacity:0;
}
.dt-root[data-state="folding"] .dt-air{ opacity:var(--air,1); }
.dt-facet{
  --l:.7;
  fill:color-mix(in oklab,var(--dt-paper-lit) calc(var(--l) * 100%),var(--dt-paper-dim));
  stroke:color-mix(in oklab,var(--dt-paper-lit) calc(var(--l) * 100%),var(--dt-paper-dim));
  stroke-width:.026; stroke-linejoin:round; paint-order:stroke fill;
}
.dt-wake path{ fill:none; stroke:var(--dt-wake); stroke-width:.023; stroke-linecap:round; opacity:.55; }
.dt-verdict{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  gap:calc(var(--u) * .22); opacity:0; pointer-events:none; }
.dt-root[data-state="sent"] .dt-verdict,.dt-root[data-state="resetting"] .dt-verdict{ opacity:var(--verdict,1); }
.dt-tick{ width:calc(var(--u) * .34); height:calc(var(--u) * .34); overflow:visible; flex:none; }
.dt-tick path{ fill:none; stroke:var(--dt-accent); stroke-width:3; stroke-linecap:round; stroke-linejoin:round;
  stroke-dasharray:100; stroke-dashoffset:calc(100 - var(--tick,0) * 100); opacity:calc(var(--tick,0) * 6);
  filter:drop-shadow(0 0 6px color-mix(in oklch,var(--dt-accent) 70%,transparent)); }
.dt-word{ font-weight:600; font-size:calc(var(--u) * .34); letter-spacing:-.01em; color:var(--dt-text);
  transform:translateX(calc(var(--w) * -.051 * (1 - var(--word,0)))); opacity:var(--word,0); }
.dt-wait{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; gap:.5em;
  font-size:calc(var(--u) * .26); color:var(--muted-foreground); opacity:0; pointer-events:none;
  transition:opacity .25s linear; }
.dt-root[data-wait] .dt-wait{ opacity:1; }
.dt-wait i{ width:.4em; height:.4em; border-radius:50%; background:var(--dt-accent); animation:dt-pulse 1s ease-in-out infinite; }
@keyframes dt-pulse{ 50%{ opacity:.3; } }
.dt-sr{ position:absolute; width:1px; height:1px; margin:-1px; padding:0; overflow:hidden;
  clip-path:inset(50%); white-space:nowrap; }
@media (forced-colors:active){
  .dt-btn{ background:ButtonFace; border:1px solid ButtonText; box-shadow:none; }
  .dt-label{ color:ButtonText; }
}
@media (prefers-reduced-motion:reduce){
  .dt-air{ display:none; }
  .dt-root[data-state] .dt-btn,.dt-root[data-state] .dt-verdict{ transition:opacity .18s linear; }
  .dt-word{ transform:none; }
  .dt-tick path{ stroke-dashoffset:0; }
  .dt-wait i{ animation:none; }
}
`

export default function DartSendButton({
  label = 'Send',
  ariaLabel = 'Send message',
  sentLabel = 'Sent',
  sendingLabel = 'Sending',
  holdMs = 1500,
  manual = false,
  onSend,
  onDone,
  className = '',
  ref,
}: DartSendButtonProps) {
  const [state, setState] = useState<DartState>('idle')
  const [announce, setAnnounce] = useState('')

  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const slotRefs = useRef<(SVGPathElement | null)[]>([])
  const wakeARef = useRef<SVGPathElement>(null)
  const wakeBRef = useRef<SVGPathElement>(null)
  const refocus = useRef(false)

  const opts = useRef({ holdMs, sentLabel, onSend, onDone, manual })
  opts.current = { holdMs, sentLabel, onSend, onDone, manual }

  const api = useRef<DartHandle | null>(null)

  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const el: HTMLDivElement = node
    let raf = 0
    let t0 = 0
    let timer = 0
    let flying = false
    let st: DartState = 'idle'
    let result: boolean | null = null
    let backAt = T_REST + 1500 + BACK_GAP

    const prop = (k: string, v: string) => el.style.setProperty(k, v)
    const set = (v: DartState) => {
      st = v
      setState(v)
    }

    function paint(t: number) {
      const s = sample(t)
      const F = facets(s)
      const order = F.map((f, i) => [i, (f.pts[0].z + f.pts[1].z + f.pts[2].z) / 3] as const)
        .sort((a, b) => b[1] - a[1])
        .map((r) => r[0])
      const c = Math.cos(s.nose - NOSE0)
      const sn = Math.sin(s.nose - NOSE0)
      order.forEach((fi, slot) => {
        const e = slotRefs.current[slot]
        if (!e) return
        const f = F[fi]
        const n = cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0]))
        const l = 0.45 + 0.55 * Math.min(1, Math.abs(dot(unit(n), LIGHT)))
        const d = f.pts.map((p) => {
          const x = p.x * c + p.y * sn + s.x
          const y = -p.x * sn + p.y * c + s.y
          return `${x.toFixed(4)} ${y.toFixed(4)}`
        })
        e.setAttribute('d', `M${d[0]}L${d[1]}L${d[2]}Z`)
        e.style.setProperty('--l', l.toFixed(3))
        e.style.setProperty('stroke-width', (2 * s.ins).toFixed(4))
        e.style.setProperty('opacity', f.flap ? s.flap.toFixed(3) : '1')
      })
      wakeARef.current?.setAttribute('d', wakePath(t, 1))
      wakeBRef.current?.setAttribute('d', wakePath(t, -1))
      prop('--air', s.fade.toFixed(3))
      const ok = result === true
      prop('--word', ok ? easeOut(span(T_WORD, t)).toFixed(3) : '0')
      prop('--tick', ok ? easeOut(span(T_TICK, t)).toFixed(3) : '0')
      const back: Span = [backAt, backAt + BACK_LEN]
      prop('--verdict', (1 - span(back, t)).toFixed(3))
      if (t >= backAt) {
        const k = easeOut(span(back, t))
        prop('--drop', (-0.097 * (1 - k)).toFixed(4))
        prop('--btn-in', k.toFixed(3))
      }
    }

    function finish(reduced = false) {
      flying = false
      raf = 0
      delete el.dataset.wait
      const ok = result !== false
      if (!reduced) {
        for (const k of ['--word', '--tick', '--verdict', '--air', '--drop', '--btn-in']) el.style.removeProperty(k)
      }
      set('idle')
      if (!reduced) paint(0)
      opts.current.onDone?.(ok)
    }

    function tick(now: number) {
      let t = now - t0
      // The seat stays empty until the outcome is known.
      if (t >= T_SENT && result === null) {
        t0 = now - T_SENT
        t = T_SENT
        el.dataset.wait = ''
      } else if (result !== null) {
        delete el.dataset.wait
      }
      if (t >= T_SENT && st === 'folding') {
        if (result) {
          set('sent')
          setAnnounce(opts.current.sentLabel)
        } else if (result === false) {
          backAt = t
          set('resetting')
        }
      }
      paint(t)
      if (t >= backAt && st === 'sent') set('resetting')
      if (t >= backAt + BACK_LEN) {
        finish()
        return
      }
      raf = requestAnimationFrame(tick)
    }

    function reducedResolve() {
      if (result) {
        prop('--word', '1')
        prop('--tick', '1')
        prop('--verdict', '1')
        set('sent')
        setAnnounce(opts.current.sentLabel)
        timer = window.setTimeout(() => finish(true), Math.max(0, opts.current.holdMs))
      } else {
        finish(true)
      }
    }

    function play() {
      if (flying) return
      flying = true
      result = opts.current.manual ? null : true
      refocus.current = document.activeElement === btnRef.current
      backAt = T_REST + Math.max(0, opts.current.holdMs) + BACK_GAP
      setAnnounce('')
      if (!opts.current.manual) opts.current.onSend?.()
      if (prefersReduced()) {
        if (result === null) set('waiting')
        else reducedResolve()
        return
      }
      set('folding')
      t0 = performance.now()
      paint(0)
      raf = requestAnimationFrame(tick)
    }

    function settle(ok: boolean) {
      if (!flying || result !== null) return
      result = ok
      if (st === 'waiting') reducedResolve()
    }

    api.current = { play, settle }
    paint(0)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      api.current = null
    }
  }, [])

  useImperativeHandle(ref, () => ({
    play: () => api.current?.play(),
    settle: (ok: boolean) => api.current?.settle(ok),
  }))

  useEffect(() => {
    if (state === 'idle' && refocus.current) {
      refocus.current = false
      const a = document.activeElement
      if (!a || a === document.body) btnRef.current?.focus({ preventScroll: true })
    }
  }, [state])

  const onClick = useCallback(() => {
    if (!opts.current.manual) api.current?.play()
  }, [])

  return (
    <div ref={rootRef} className={`dt-root ${className}`} data-state={state}>
      <style>{STYLES}</style>
      <div className="dt-seat">
        <button
          ref={btnRef}
          type={manual ? 'submit' : 'button'}
          className="dt-btn"
          aria-label={ariaLabel}
          disabled={state !== 'idle'}
          onClick={onClick}
        >
          <span className="dt-label">{state === 'waiting' ? sendingLabel : label}</span>
        </button>

        <svg className="dt-air" viewBox="-1.5 -1.9 4.2 2.9" aria-hidden="true" focusable="false">
          <g className="dt-wake">
            <path ref={wakeARef} />
            <path ref={wakeBRef} />
          </g>
          <g>
            {[0, 1, 2, 3].map((i) => (
              <path
                key={i}
                className="dt-facet"
                ref={(n) => {
                  slotRefs.current[i] = n
                }}
              />
            ))}
          </g>
        </svg>

        <span className="dt-wait" aria-hidden="true">
          <i />
          {sendingLabel}
        </span>

        <span className="dt-verdict" aria-hidden="true">
          <svg className="dt-tick" viewBox="0 0 24 24" focusable="false">
            <path d="M3.4 12.6 9.4 18.4 20.6 5.8" pathLength={100} />
          </svg>
          <span className="dt-word">{sentLabel}</span>
        </span>
      </div>
      <p className="dt-sr" role="status" aria-live="polite">
        {announce}
      </p>
    </div>
  )
}
