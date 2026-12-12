import { contactSchema } from '@/lib/contact-schema'
import { site } from '@/lib/site'

/*
 * Contact endpoint.
 * Delivery uses Resend (https://resend.com). Set these in .env.local / Vercel:
 *   RESEND_API_KEY      your Resend API key
 *   CONTACT_TO_EMAIL    where inquiries should arrive
 *   CONTACT_FROM_EMAIL  optional, a sender on your verified domain
 * Without them, development logs the message and reports success; production returns 503
 * so the form can point visitors to the direct email instead.
 */

const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map<string, number[]>()

function rateLimited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > MAX_PER_WINDOW
}

function reference() {
  return `TX-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (rateLimited(ip)) {
    return Response.json({ ok: false, error: 'rate_limited' }, { status: 429 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  const parsed = contactSchema.safeParse(body)
  if (!parsed.success) {
    const fields: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form')
      fields[key] ??= issue.message
    }
    return Response.json({ ok: false, error: 'invalid', fields }, { status: 422 })
  }

  const data = parsed.data
  const ref = reference()

  // Honeypot filled: pretend success, send nothing.
  if (data.website) return Response.json({ ok: true, ref })

  const text = [
    `Reference: ${ref}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Interested in: ${data.topics.length ? data.topics.join(', ') : 'not specified'}`,
    `Budget: ${data.budget ?? 'not specified'}`,
    '',
    data.message,
  ].join('\n')

  const key = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO_EMAIL

  if (!key || !to) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[contact] Delivery not configured, message logged only.\n${text}`)
      return Response.json({ ok: true, ref, preview: true })
    }
    return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || `${site.handle} Portfolio <onboarding@resend.dev>`,
      to: [to],
      reply_to: data.email,
      subject: `New inquiry from ${data.name} (${ref})`,
      text,
    }),
  })

  if (!res.ok) {
    console.error('[contact] Resend error', res.status, await res.text().catch(() => ''))
    return Response.json({ ok: false, error: 'send_failed' }, { status: 502 })
  }

  return Response.json({ ok: true, ref })
}
