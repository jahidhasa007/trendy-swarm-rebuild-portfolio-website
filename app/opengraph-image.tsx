import { ImageResponse } from 'next/og'
import { site } from '@/lib/site'

export const alt = `${site.handle}, ${site.fullName}. Real products, built with AI.`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const LIME = '#c8f542'

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: 'radial-gradient(70% 90% at 85% 10%, rgba(140,190,40,0.28), transparent 60%), #111317',
        color: '#f2f3f5',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 14,
            background: LIME,
            color: '#1d2410',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 34,
            fontWeight: 800,
          }}
        >
          {site.handle.charAt(0)}
        </div>
        <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 2 }}>{site.handle}</div>
        <div style={{ marginLeft: 'auto', fontSize: 24, color: '#9aa0a8' }}>{`${site.fullName}, aka ${site.alias}`}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>Real products,</div>
        <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: LIME }}>built with AI.</div>
      </div>

      <div style={{ display: 'flex', gap: 14, fontSize: 24, color: '#b7bcc4' }}>
        {['Restaurant systems', 'Online stores', 'Autonomous agents'].map((t) => (
          <div
            key={t}
            style={{ display: 'flex', padding: '10px 18px', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12 }}
          >
            {t}
          </div>
        ))}
      </div>
    </div>,
    size,
  )
}
