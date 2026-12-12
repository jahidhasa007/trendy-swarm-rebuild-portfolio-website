import { cookies } from 'next/headers'
import {
  SESSION_COOKIE,
  adminConfigured,
  checkPassword,
  createSession,
  loginLimited,
  sameOrigin,
  sessionCookie,
} from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })
  if (!adminConfigured()) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })

  const limit = loginLimited(req)
  if (limit.limited) return Response.json({ ok: false, error: 'rate_limited' }, { status: 429 })

  let password = ''
  try {
    const body = (await req.json()) as { password?: unknown }
    password = typeof body.password === 'string' ? body.password.slice(0, 200) : ''
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  if (!checkPassword(password)) {
    limit.fail()
    return Response.json({ ok: false, error: 'wrong_password' }, { status: 401 })
  }

  const jar = await cookies()
  jar.set(SESSION_COOKIE, createSession(), sessionCookie)
  return Response.json({ ok: true })
}
