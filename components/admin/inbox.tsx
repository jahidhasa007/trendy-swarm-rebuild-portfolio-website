'use client'

import { ArrowUpRight, Check, CircleAlert, Inbox as InboxIcon, LoaderCircle, Mail, RefreshCw, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { InboxMessage } from '@/lib/admin/inbox'
import { cn } from '@/lib/utils'

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; messages: InboxMessage[] }
  | { kind: 'off' }
  | { kind: 'error'; message: string }

/** Loads the inbox once on mount (so the tab can show a count) and on refresh. */
export function useInbox() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoad((l) => (l.kind === 'ready' ? l : { kind: 'loading' }))
    try {
      const res = await fetch('/api/admin/inbox', { cache: 'no-store' })
      const out = await res.json().catch(() => ({}))
      if (res.ok && out.ok) setLoad({ kind: 'ready', messages: out.messages })
      else if (res.status === 503) setLoad({ kind: 'off' })
      else if (res.status === 401) setLoad({ kind: 'error', message: 'Your session ended. Reload the page and log in again.' })
      else setLoad({ kind: 'error', message: 'Could not load the inbox. Check that the GitHub token has "Issues: Read and write".' })
    } catch {
      setLoad({ kind: 'error', message: 'Could not reach the server. Check your connection and try again.' })
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const mark = async (id: string, done: boolean) => {
    setBusy(id)
    setFailed(null)
    try {
      const res = await fetch('/api/admin/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, done }),
      })
      if (res.ok) {
        setLoad((l) => (l.kind === 'ready' ? { ...l, messages: l.messages.map((m) => (m.id === id ? { ...m, done } : m)) } : l))
      } else {
        setFailed('Could not update the message. Try again, or reload the page.')
      }
    } catch {
      setFailed('Could not reach the server. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  const unread = load.kind === 'ready' ? load.messages.filter((m) => !m.done).length : 0
  return { load, busy, failed, unread, refresh, mark }
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export function InboxPanel({ inbox, mode }: { inbox: ReturnType<typeof useInbox>; mode: 'github' | 'local' | 'none' }) {
  const { load, busy, failed, refresh, mark } = inbox
  const [view, setView] = useState<'new' | 'done'>('new')

  if (load.kind === 'off')
    return (
      <Note tone="warn" title="The inbox is not set up yet">
        Messages from the contact form are kept as issues in the site&apos;s GitHub repository, which must be private so
        visitors&apos; details stay private. Add <code className="font-mono">GITHUB_TOKEN</code> in Vercel with &quot;Contents&quot; and
        &quot;Issues&quot; set to Read and write, then redeploy. Until then the form asks visitors to email you directly.
      </Note>
    )

  const messages = load.kind === 'ready' ? load.messages : []
  const shown = messages.filter((m) => (view === 'done' ? m.done : !m.done))
  const counts = { new: messages.filter((m) => !m.done).length, done: messages.filter((m) => m.done).length }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Messages" className="flex gap-1 rounded-xl border border-white/10 p-1">
          {(['new', 'done'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] transition-colors',
                view === v ? 'bg-white/10 text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {v === 'new' ? 'New' : 'Done'} <span className="ml-1 font-mono text-[11px] tabular-nums opacity-70">{counts[v]}</span>
            </button>
          ))}
        </div>
        <span className="mr-auto text-[12px] text-muted-foreground">
          {mode === 'github' ? 'Kept as private issues in your GitHub repository.' : 'Development: kept in .data/inbox.json.'}
        </span>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <RefreshCw className={cn('size-3.5', load.kind === 'loading' && 'animate-spin')} /> Refresh
        </button>
      </div>

      {load.kind === 'error' && (
        <Note tone="error" title="Inbox problem">
          {load.message}
        </Note>
      )}

      {failed && (
        <Note tone="error" title="Not updated">
          {failed}
        </Note>
      )}

      {load.kind === 'loading' && (
        <div className="grid gap-3" aria-busy="true" aria-label="Loading messages">
          {[0, 1].map((k) => (
            <div key={k} className="h-36 animate-pulse rounded-2xl border border-white/10 bg-white/[0.025]" />
          ))}
        </div>
      )}

      {load.kind === 'ready' && shown.length === 0 && (
        <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
          <InboxIcon className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{view === 'new' ? 'No new messages' : 'Nothing marked done yet'}</p>
          <p className="max-w-[42ch] text-sm text-muted-foreground">
            {view === 'new'
              ? 'When someone sends the contact form on your site, it shows up here.'
              : 'Messages you mark done move here, so New stays short.'}
          </p>
        </div>
      )}

      {shown.map((m) => (
        <article key={m.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
          <header className="flex flex-wrap items-start gap-x-4 gap-y-1">
            <div className="mr-auto min-w-0">
              <h2 className="font-display text-lg font-semibold">{m.name}</h2>
              <a href={`mailto:${m.email}`} className="break-all text-sm text-primary underline-offset-4 hover:underline">
                {m.email}
              </a>
            </div>
            <p className="text-right font-mono text-[11px] text-muted-foreground">
              {when(m.receivedAt)}
              {m.ref && <span className="block">ref {m.ref}</span>}
            </p>
          </header>

          {(m.topics.length > 0 || m.budget) && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {m.topics.map((t) => (
                <li key={t} className="rounded-md border border-white/10 px-2 py-0.5 text-[12px] text-muted-foreground">
                  {t}
                </li>
              ))}
              {m.budget && <li className="rounded-md bg-primary/10 px-2 py-0.5 text-[12px] text-primary">Budget: {m.budget}</li>}
            </ul>
          )}

          <p className="mt-4 max-w-[70ch] whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/90">{m.message}</p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a
              href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: your message${m.ref ? ` (${m.ref})` : ''}`)}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-[13px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <Mail className="size-3.5" /> Reply
            </a>
            <button
              type="button"
              disabled={busy === m.id}
              onClick={() => mark(m.id, !m.done)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3.5 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              {busy === m.id ? (
                <LoaderCircle className="size-3.5 animate-spin" />
              ) : m.done ? (
                <Undo2 className="size-3.5" />
              ) : (
                <Check className="size-3.5" />
              )}
              {m.done ? 'Move back to New' : 'Mark done'}
            </button>
            {m.url && (
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Open on GitHub <ArrowUpRight className="size-3" />
              </a>
            )}
          </div>
        </article>
      ))}
    </section>
  )
}

function Note({ tone, title, children }: { tone: 'warn' | 'error'; title: string; children: React.ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-xl border px-4 py-3 text-sm',
        tone === 'warn' ? 'border-amber-300/30 bg-amber-300/10' : 'border-red-400/30 bg-red-400/10',
      )}
    >
      <CircleAlert className={cn('mt-0.5 size-4 shrink-0', tone === 'warn' ? 'text-amber-300' : 'text-red-300')} />
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 text-muted-foreground">{children}</div>
      </div>
    </div>
  )
}
