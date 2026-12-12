'use client'

import { LoaderCircle, LockKeyhole } from 'lucide-react'
import { useState } from 'react'

const MESSAGES: Record<string, string> = {
  wrong_password: 'That password is not right.',
  rate_limited: 'Too many tries. Wait 15 minutes and try again.',
  not_configured: 'The admin password is not set on the server.',
}

export function LoginForm({ handle }: { handle: string }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const out = await res.json().catch(() => ({}))
      if (res.ok && out.ok) location.reload()
      else setError(MESSAGES[out.error] ?? 'Could not log in. Try again.')
    } catch {
      setError('Could not reach the server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 text-foreground">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <LockKeyhole className="size-5" />
          </span>
          <div>
            <p className="font-display text-lg font-bold tracking-[0.06em]">{handle}</p>
            <p className="text-sm text-muted-foreground">Admin panel</p>
          </div>
        </div>
        <label htmlFor="admin-password" className="mb-1.5 block text-[13px] font-medium">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary/70 focus:ring-2 focus:ring-primary/20"
        />
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !password}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          Log in
        </button>
      </form>
    </main>
  )
}
