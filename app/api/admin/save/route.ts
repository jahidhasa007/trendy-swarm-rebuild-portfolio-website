import { sameOrigin, sessionFrom, validSession } from '@/lib/admin/auth'
import { CONTENT_PATH, ConflictError, type DocChange, LIBRARY_PATH, type Upload, saveDocs, storeMode } from '@/lib/admin/store'
import { contentSchema } from '@/lib/content-schema'
import { librarySchema } from '@/lib/library-schema'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/* Uploaded images: already resized to WebP in the browser; checked again here. */
const MAX_FILES = 8
const MAX_FILE_BYTES = 2_500_000
const NAME = /^[a-z0-9][a-z0-9-]{0,59}\.(webp|png|jpe?g)$/

function looksLikeImage(buf: Buffer, ext: string) {
  if (ext === 'webp') return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
  if (ext === 'png') return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })
  if (!validSession(sessionFrom(req))) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  if (storeMode() === 'none') return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })

  let body: { content?: unknown; version?: unknown; library?: unknown; libraryVersion?: unknown; uploads?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  // Either file, or both: each comes with the version it was loaded at.
  const SHA = /^[0-9a-f]{40}$/
  const changes: DocChange[] = []
  const issues: { path: string; message: string }[] = []
  if (body.content !== undefined) {
    const parsed = contentSchema.safeParse(body.content)
    if (!parsed.success) issues.push(...parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
    else if (typeof body.version !== 'string' || !SHA.test(body.version)) return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
    else changes.push({ path: CONTENT_PATH, value: parsed.data, base: body.version })
  }
  if (body.library !== undefined) {
    const parsed = librarySchema.safeParse(body.library)
    if (!parsed.success) issues.push(...parsed.error.issues.map((i) => ({ path: ['library', ...i.path].join('.'), message: i.message })))
    else if (typeof body.libraryVersion !== 'string' || !SHA.test(body.libraryVersion)) return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
    else changes.push({ path: LIBRARY_PATH, value: parsed.data, base: body.libraryVersion })
  }
  if (issues.length) return Response.json({ ok: false, error: 'invalid', issues: issues.slice(0, 20) }, { status: 422 })
  if (!changes.length) return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })

  const list = Array.isArray(body.uploads) ? body.uploads : []
  if (list.length > MAX_FILES) return Response.json({ ok: false, error: 'too_many_files' }, { status: 413 })
  const uploads: Upload[] = []
  for (const item of list) {
    const { name, data } = (item ?? {}) as { name?: unknown; data?: unknown }
    if (typeof name !== 'string' || !NAME.test(name) || typeof data !== 'string') {
      return Response.json({ ok: false, error: 'bad_file' }, { status: 400 })
    }
    const buf = Buffer.from(data, 'base64')
    const ext = name.split('.').pop()!.replace('jpeg', 'jpg')
    if (buf.length === 0 || buf.length > MAX_FILE_BYTES || !looksLikeImage(buf, ext)) {
      return Response.json({ ok: false, error: 'bad_file', file: name }, { status: 400 })
    }
    uploads.push({ path: `public/images/uploads/${name}`, data: buf })
  }

  try {
    const { versions, commitUrl } = await saveDocs(changes, uploads)
    return Response.json({ ok: true, version: versions[CONTENT_PATH], libraryVersion: versions[LIBRARY_PATH], commitUrl })
  } catch (e) {
    if (e instanceof ConflictError) return Response.json({ ok: false, error: 'conflict' }, { status: 409 })
    console.error('[admin] save failed', e)
    return Response.json({ ok: false, error: 'save_failed' }, { status: 502 })
  }
}
