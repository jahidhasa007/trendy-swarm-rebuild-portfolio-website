import { cookies } from 'next/headers'
import { SESSION_COOKIE, sameOrigin, sessionCookie } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })
  const jar = await cookies()
  jar.set(SESSION_COOKIE, '', { ...sessionCookie, maxAge: 0 })
  return Response.json({ ok: true })
}
