import { InboxNotConfigured, addMessage } from '@/lib/admin/inbox'
import { contactSchema } from '@/lib/contact-schema'
import { site } from '@/lib/site'

/*
 * Contact endpoint. Messages are kept in the admin panel's inbox (/admin, Inbox tab); see
 * lib/admin/inbox.ts for where they are stored. Production needs GITHUB_TOKEN for that; without it
 * the endpoint returns 503 so the form can point visitors to the direct email instead.
 *
 * Email notifications are off. To turn them on later, set CONTACT_EMAIL=on together with the
 * Resend settings in .env.example. A failed email never loses the message: it is already saved.
 */

export const runtime = 'nodejs'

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

  try {
    await addMessage({
      ref,
      name: data.name,
      email: data.email,
      topics: [...data.topics],
      budget: data.budget ?? null,
      message: data.message,
    })
  } catch (e) {
    if (e instanceof InboxNotConfigured) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })
    console.error('[contact] could not save the message', e)
    return Response.json({ ok: false, error: 'send_failed' }, { status: 502 })
  }

  if (process.env.CONTACT_EMAIL === 'on') await notify(ref, data).catch((e) => console.error('[contact] email failed', e))

  return Response.json({ ok: true, ref })
}

type Contact = ReturnType<typeof contactSchema.parse>

async function notify(ref: string, data: Contact) {
  const key = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO_EMAIL
  if (!key || !to) return
  const text = [
    `Reference: ${ref}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Interested in: ${data.topics.length ? data.topics.join(', ') : 'not specified'}`,
    `Budget: ${data.budget ?? 'not specified'}`,
    '',
    data.message,
  ].join('\n')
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
  if (!res.ok) throw new Error(`Resend ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`)
}
