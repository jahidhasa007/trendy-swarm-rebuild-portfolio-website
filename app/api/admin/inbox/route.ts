import { sameOrigin, sessionFrom, validSession } from '@/lib/admin/auth'
import { InboxNotConfigured, listMessages, setDone } from '@/lib/admin/inbox'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/* GET: the inbox, newest first. POST { id, done }: mark a message done or move it back. */

export async function GET(req: Request) {
  if (!validSession(sessionFrom(req))) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  try {
    return Response.json({ ok: true, messages: await listMessages() })
  } catch (e) {
    if (e instanceof InboxNotConfigured) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })
    console.error('[inbox] list failed', e)
    return Response.json({ ok: false, error: 'load_failed' }, { status: 502 })
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })
  if (!validSession(sessionFrom(req))) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })

  let body: { id?: unknown; done?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }
  if (typeof body.id !== 'string' || !/^[\w-]{1,64}$/.test(body.id) || typeof body.done !== 'boolean') {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  try {
    await setDone(body.id, body.done)
    return Response.json({ ok: true })
  } catch (e) {
    if (e instanceof InboxNotConfigured) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })
    console.error('[inbox] update failed', e)
    return Response.json({ ok: false, error: 'update_failed' }, { status: 502 })
  }
}
