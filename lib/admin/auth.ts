import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

/*
 * Admin login for /admin: one password (ADMIN_PASSWORD) and a signed, HttpOnly session cookie.
 * Server-only: never import this from a client component.
 */

export const SESSION_COOKIE = 'admin_session'
const MAX_AGE_S = 60 * 60 * 24 * 7 // a week

function password() {
  const p = process.env.ADMIN_PASSWORD
  return p && p.length >= 8 ? p : null
}

function signingKey() {
  const p = password()
  return p ? createHash('sha256').update(`admin-session:${p}`).digest() : null
}

/** The panel is off until a password of at least 8 characters is set. */
export function adminConfigured() {
  return password() !== null
}

export function checkPassword(input: string) {
  const p = password()
  if (!p) return false
  const a = createHash('sha256').update(input).digest()
  const b = createHash('sha256').update(p).digest()
  return timingSafeEqual(a, b)
}

function sign(payload: string) {
  return createHmac('sha256', signingKey()!).update(payload).digest()
}

export function createSession() {
  const payload = String(Date.now() + MAX_AGE_S * 1000)
  return `${payload}.${sign(payload).toString('base64url')}`
}

/** True for an unexpired cookie signed with the current password (changing it logs everyone out). */
export function validSession(value: string | undefined) {
  if (!value || !signingKey()) return false
  const [payload, sig] = value.split('.')
  if (!payload || !sig) return false
  const exp = Number(payload)
  if (!Number.isFinite(exp) || exp < Date.now()) return false
  const want = sign(payload)
  const got = Buffer.from(sig, 'base64url')
  return got.length === want.length && timingSafeEqual(got, want)
}

export const sessionCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: MAX_AGE_S,
}

/** Reads the session cookie from a request's Cookie header. */
export function sessionFrom(req: Request) {
  const raw = req.headers.get('cookie') ?? ''
  const hit = raw.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  return hit ? decodeURIComponent(hit.slice(SESSION_COOKIE.length + 1)) : undefined
}

/** Admin POSTs must come from this site's own pages (the cookie is SameSite=Strict as well). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/* A few wrong passwords per address, then a 15-minute wait. */
const WINDOW_MS = 15 * 60 * 1000
const MAX_TRIES = 6
const tries = new Map<string, number[]>()

export function loginLimited(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const now = Date.now()
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  tries.set(ip, recent)
  return { limited: recent.length >= MAX_TRIES, fail: () => tries.set(ip, [...recent, now]) }
}
