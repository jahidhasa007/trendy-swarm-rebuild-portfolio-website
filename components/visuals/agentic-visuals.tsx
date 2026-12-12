/*
 * Agentic AI visuals for the Services roll: one small animated "system diagram" per service,
 * drawn in SVG in the theme colour. Plain markup with CSS keyframes (agv-*, in globals.css) and
 * SMIL motion for the travelling packets, so a card is cheap to repeat around the ring. The roll
 * pauses all of it while its stage is off screen.
 *
 * All cards share a 380 x 250 viewBox, a dotted grid and a mono label strip.
 */

import type { ReactNode } from 'react'

const P = 'var(--primary)'
const INK = 'rgb(255 255 255 / 0.85)'
const MUTE = 'rgb(255 255 255 / 0.4)'
const LINE = 'rgb(255 255 255 / 0.12)'

function Frame({ tag, status, children }: { tag: string; status: string; children: ReactNode }) {
  return (
    <div className="agv relative size-full overflow-hidden bg-[radial-gradient(120%_90%_at_80%_0%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_60%),linear-gradient(160deg,color-mix(in_oklch,var(--surface)_92%,white_3%),var(--background))]">
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-60 [background-image:radial-gradient(rgb(255_255_255/0.09)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_85%)]"
      />
      <svg viewBox="0 0 380 250" className="absolute inset-0 size-full" aria-hidden="true">
        {children}
      </svg>
      <div className="absolute inset-x-3 top-3 flex items-center justify-between font-mono text-[10px] leading-none">
        <span className="rounded-full border border-white/10 bg-black/40 px-2 py-1 text-white/70">{tag}</span>
        <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2 py-1 text-primary">
          <span className="agv-blink size-1.5 rounded-full bg-primary shadow-[0_0_6px_var(--primary)]" />
          {status}
        </span>
      </div>
    </div>
  )
}

/* A node: rounded box with a mono label. */
function Node({ x, y, w = 74, h = 26, label, hot, delay = 0 }: { x: number; y: number; w?: number; h?: number; label: string; hot?: boolean; delay?: number }) {
  return (
    <g>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={8}
        fill="rgb(10 10 16 / 0.85)"
        stroke={hot ? P : LINE}
        strokeWidth={hot ? 1.3 : 1}
        className={hot ? 'agv-glow' : undefined}
        style={hot ? { animationDelay: `${delay}s` } : undefined}
      />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontFamily="var(--font-mono, monospace)" fill={hot ? INK : MUTE}>
        {label}
      </text>
    </g>
  )
}

/* A connector with a dashed flow and a packet riding it. */
function Flow({ d, dur = 2.2, begin = 0, packet = true }: { d: string; dur?: number; begin?: number; packet?: boolean }) {
  return (
    <g>
      <path d={d} fill="none" stroke={LINE} strokeWidth={1} />
      <path d={d} fill="none" stroke={P} strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="3 7" className="agv-dash" />
      {packet && (
        <circle r={2.6} fill={P} style={{ filter: 'drop-shadow(0 0 3px var(--primary))' }}>
          <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" path={d} />
        </circle>
      )}
    </g>
  )
}

/* 01 Web development: a prompt becomes code, the code becomes a live page, block by block. */
export function WebBuildVisual() {
  return (
    <Frame tag="agent / build" status="rendering">
      {/* code panel */}
      <rect x="22" y="46" width="128" height="172" rx="10" fill="rgb(8 8 13 / 0.9)" stroke={LINE} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect
          key={i}
          x={34 + (i % 3) * 8}
          y={62 + i * 18}
          width={[70, 52, 88, 40, 64, 76, 46, 58][i]}
          height="5"
          rx="2.5"
          fill={i === 3 ? P : 'rgb(255 255 255 / 0.22)'}
          className="agv-type"
          style={{ animationDelay: `${i * 0.28}s` }}
        />
      ))}
      <Flow d="M150 132 C 175 132, 180 132, 206 132" dur={1.6} />
      {/* browser */}
      <rect x="206" y="46" width="154" height="172" rx="10" fill="rgb(8 8 13 / 0.9)" stroke={P} strokeOpacity="0.45" />
      <line x1="206" y1="64" x2="360" y2="64" stroke={LINE} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={216 + i * 8} cy="55" r="2.2" fill={i === 2 ? P : 'rgb(255 255 255 / 0.2)'} />
      ))}
      <rect x="218" y="76" width="130" height="38" rx="6" fill={P} fillOpacity="0.16" stroke={P} strokeOpacity="0.4" className="agv-pop" style={{ animationDelay: '0.4s' }} />
      <rect x="218" y="122" width="62" height="44" rx="6" fill="rgb(255 255 255 / 0.07)" className="agv-pop" style={{ animationDelay: '0.9s' }} />
      <rect x="286" y="122" width="62" height="44" rx="6" fill="rgb(255 255 255 / 0.07)" className="agv-pop" style={{ animationDelay: '1.2s' }} />
      <rect x="218" y="174" width="84" height="10" rx="5" fill={P} fillOpacity="0.7" className="agv-pop" style={{ animationDelay: '1.6s' }} />
      <rect x="218" y="190" width="56" height="6" rx="3" fill="rgb(255 255 255 / 0.15)" className="agv-pop" style={{ animationDelay: '1.8s' }} />
      {/* agent cursor */}
      <g className="agv-cursor">
        <path d="M0 0 L0 13 L4 9.5 L7 15 L9.5 14 L6.5 8.5 L11 8.5 Z" fill="white" stroke="black" strokeWidth="0.6" />
        <rect x="10" y="12" width="30" height="12" rx="6" fill={P} />
        <text x="25" y="20.5" textAnchor="middle" fontSize="7.5" fontFamily="var(--font-mono, monospace)" fill="black">agent</text>
      </g>
    </Frame>
  )
}

/* 02 E-commerce: an order flows through agents for stock, payment and shipping. */
export function CommerceVisual() {
  return (
    <Frame tag="agent / commerce" status="orders live">
      <Node x={62} y={125} label="new order" hot />
      <Flow d="M99 125 C 130 125, 140 80, 172 80" dur={2} />
      <Flow d="M99 125 L 172 125" dur={2} begin={0.5} />
      <Flow d="M99 125 C 130 125, 140 170, 172 170" dur={2} begin={1} />
      <Node x={210} y={80} label="stock" hot delay={0.2} />
      <Node x={210} y={125} label="payment" hot delay={0.7} />
      <Node x={210} y={170} label="fraud check" w={80} hot delay={1.2} />
      <Flow d="M247 80 C 280 80, 285 125, 312 125" dur={2} begin={0.3} />
      <Flow d="M249 125 L 312 125" dur={2} begin={0.8} />
      <Flow d="M250 170 C 280 170, 285 125, 312 125" dur={2} begin={1.3} />
      <circle cx="336" cy="125" r="22" fill="rgb(10 10 16 / 0.9)" stroke={P} strokeWidth="1.4" className="agv-glow" />
      <path d="M326 125 l7 7 l13 -14" fill="none" stroke={P} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="agv-check" />
      <text x="336" y="164" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono, monospace)" fill={MUTE}>shipped</text>
      {/* revenue ticker */}
      <g transform="translate(22 196)">
        {[10, 16, 12, 22, 18, 28, 24, 34].map((h, i) => (
          <rect key={i} x={i * 9} y={34 - h} width="6" height={h} rx="1.5" fill={P} fillOpacity={0.25 + i * 0.08} className="agv-bar" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </g>
    </Frame>
  )
}

/* 03 AI-assisted development: write, agent review, test, ship, as a loop with a scanning reviewer. */
export function ReviewLoopVisual() {
  const steps = ['write', 'review', 'test', 'ship']
  return (
    <Frame tag="agents > master" status="reviewing">
      {/* diff card */}
      <rect x="22" y="46" width="176" height="176" rx="10" fill="rgb(8 8 13 / 0.9)" stroke={LINE} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const add = i === 2 || i === 3 || i === 6
        const del = i === 5
        return (
          <g key={i}>
            <rect x="30" y={58 + i * 19} width="160" height="15" rx="3" fill={add ? P : del ? 'rgb(255 90 110)' : 'transparent'} fillOpacity={add || del ? 0.1 : 0} />
            <text x="36" y={69 + i * 19} fontSize="9" fontFamily="var(--font-mono, monospace)" fill={add ? P : del ? 'rgb(255 120 135)' : MUTE}>
              {add ? '+' : del ? '-' : ' '}
            </text>
            <rect x="48" y={63 + i * 19} width={[90, 64, 110, 82, 58, 96, 74, 50][i]} height="5" rx="2.5" fill="rgb(255 255 255 / 0.2)" />
            {add && <path d={`M176 ${66 + i * 19} l3 3 l6 -6`} fill="none" stroke={P} strokeWidth="1.6" strokeLinecap="round" className="agv-check" style={{ animationDelay: `${0.4 * i}s` }} />}
          </g>
        )
      })}
      {/* scanning reviewer beam */}
      <rect x="24" y="48" width="172" height="18" fill={P} fillOpacity="0.12" className="agv-scan" />
      {/* loop */}
      <circle cx="288" cy="134" r="56" fill="none" stroke={LINE} />
      <circle cx="288" cy="134" r="56" fill="none" stroke={P} strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="60 292" className="agv-orbit" />
      {steps.map((s, i) => {
        const a = (i / steps.length) * Math.PI * 2 - Math.PI / 2
        return <Node key={s} x={288 + Math.cos(a) * 56} y={134 + Math.sin(a) * 56} w={58} h={22} label={s} hot={i === 1} />
      })}
      <text x="288" y="131" textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>6</text>
      <text x="288" y="145" textAnchor="middle" fontSize="8.5" fontFamily="var(--font-mono, monospace)" fill={MUTE}>agents</text>
    </Frame>
  )
}

/* 04 Autonomous agents: an orchestrator plans and hands work to sub-agents that call tools. */
export function SwarmVisual() {
  const subs = [
    { x: 76, y: 78, l: 'planner' },
    { x: 304, y: 78, l: 'researcher' },
    { x: 76, y: 190, l: 'coder' },
    { x: 304, y: 190, l: 'tester' },
  ]
  return (
    <Frame tag="AGENT / swarm" status="autonomous">
      {subs.map((s, i) => (
        <Flow key={s.l} d={`M190 134 L ${s.x} ${s.y}`} dur={1.8} begin={i * 0.45} />
      ))}
      {subs.map((s, i) => (
        <Node key={s.l} x={s.x} y={s.y} w={78} label={s.l} hot delay={i * 0.45} />
      ))}
      {/* orchestrator core */}
      <circle cx="190" cy="134" r="40" fill="none" stroke={P} strokeOpacity="0.25" className="agv-ripple" />
      <circle cx="190" cy="134" r="40" fill="none" stroke={P} strokeOpacity="0.25" className="agv-ripple" style={{ animationDelay: '1.2s' }} />
      <circle cx="190" cy="134" r="28" fill="rgb(10 10 16 / 0.92)" stroke={P} strokeWidth="1.5" className="agv-glow" />
      <g className="agv-spin" style={{ transformOrigin: '190px 134px' }}>
        <circle cx="190" cy="134" r="18" fill="none" stroke={P} strokeWidth="1.2" strokeDasharray="4 6" />
      </g>
      <circle cx="190" cy="134" r="6" fill={P} className="agv-core" />
      <g>
        <rect x="132" y="210" width="116" height="20" rx="10" fill="rgb(10 10 16 / 0.9)" stroke={LINE} />
        <text x="190" y="223.5" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono, monospace)" fill={P}>
          plan → act → observe
        </text>
      </g>
    </Frame>
  )
}

/* 05 Creative experiments: a generative field of orbits and sparks around a seed idea. */
export function ExperimentVisual() {
  return (
    <Frame tag="lab / prototype" status="iterating">
      <g style={{ transformOrigin: '190px 136px' }} className="agv-spin-slow">
        <ellipse cx="190" cy="136" rx="120" ry="44" fill="none" stroke={P} strokeOpacity="0.35" strokeDasharray="2 6" />
        <circle cx="310" cy="136" r="4" fill={P} />
      </g>
      <g style={{ transformOrigin: '190px 136px', rotate: '60deg' }}>
        <g style={{ transformOrigin: '190px 136px' }} className="agv-spin">
          <ellipse cx="190" cy="136" rx="96" ry="34" fill="none" stroke="white" strokeOpacity="0.18" />
          <circle cx="94" cy="136" r="3" fill="white" />
        </g>
      </g>
      <g style={{ transformOrigin: '190px 136px', rotate: '-55deg' }}>
        <g style={{ transformOrigin: '190px 136px' }} className="agv-spin-rev">
          <ellipse cx="190" cy="136" rx="80" ry="28" fill="none" stroke={P} strokeOpacity="0.3" />
          <circle cx="270" cy="136" r="3.5" fill={P} />
        </g>
      </g>
      <circle cx="190" cy="136" r="22" fill={P} fillOpacity="0.15" className="agv-core" />
      <circle cx="190" cy="136" r="9" fill={P} />
      {[
        [70, 70],
        [318, 66],
        [300, 206],
        [64, 196],
        [150, 214],
        [240, 58],
      ].map(([x, y], i) => (
        <g key={i} className="agv-twinkle" style={{ animationDelay: `${i * 0.37}s`, transformOrigin: `${x}px ${y}px` }}>
          <path d={`M${x} ${y - 6} L${x + 1.5} ${y - 1.5} L${x + 6} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 6} L${x - 1.5} ${y + 1.5} L${x - 6} ${y} L${x - 1.5} ${y - 1.5} Z`} fill={i % 2 ? 'white' : P} />
        </g>
      ))}
      <text x="190" y="232" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono, monospace)" fill={MUTE}>
        idea → prototype → play test
      </text>
    </Frame>
  )
}

export const SERVICE_VISUALS: Record<string, () => ReactNode> = {
  globe: WebBuildVisual,
  bag: CommerceVisual,
  cpu: ReviewLoopVisual,
  bot: SwarmVisual,
  flask: ExperimentVisual,
}
