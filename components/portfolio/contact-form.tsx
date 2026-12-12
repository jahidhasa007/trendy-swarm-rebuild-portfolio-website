'use client'

import { AlertTriangle, Check, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'
import {
  BUDGETS,
  type ContactField,
  MESSAGE_MAX,
  MESSAGE_MIN,
  TOPICS,
} from '@/lib/contact'
import DartSendButton, { type DartHandle } from '@/components/ui/dart-send-button'
import { site } from '@/lib/site'
import { cn } from '@/lib/utils'

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; ref: string; preview?: boolean }
  | { kind: 'error'; message: string }

type Errors = Partial<Record<ContactField, string>>

const EASE = [0.16, 1, 0.3, 1] as const

const inputBase =
  'peer w-full rounded-xl border bg-background/50 px-4 text-[15px] text-foreground outline-none transition-[border-color,background-color,box-shadow] duration-300 placeholder:text-transparent focus:bg-background/70 focus:shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_14%,transparent)]'

function Field({
  id,
  label,
  error,
  children,
  hint,
}: {
  id: string
  label: string
  error?: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="relative">
      {children}
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-2 font-mono text-[10.5px] text-muted-foreground transition-all duration-200 peer-placeholder-shown:top-[1.05rem] peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-[10.5px] peer-focus:text-primary"
      >
        {label}
      </label>
      <div className="mt-1.5 flex min-h-4 items-start justify-between gap-3 px-1">
        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              id={`${id}-error`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-xs text-red-300"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
        {hint}
      </div>
    </div>
  )
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center rounded-full border px-4 text-[13px] transition-[border-color,background-color,color,scale] duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        active
          ? 'border-primary/50 bg-primary/[0.1] text-foreground'
          : 'border-white/[0.08] text-muted-foreground hover:border-white/20 hover:text-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid overflow-hidden transition-[width,margin,opacity] duration-200',
          active ? 'mr-1.5 w-3.5 opacity-100' : 'mr-0 w-0 opacity-0',
        )}
      >
        <Check className="size-3.5 text-primary" strokeWidth={2.5} />
      </span>
      {children}
    </button>
  )
}

/** Short labels for the budget bar; the stored values stay the schema's. */
const BUDGET_SHORT: Record<(typeof BUDGETS)[number], string> = {
  'Under $500': '< $500',
  '$500 to $2k': '$500–2k',
  '$2k to $5k': '$2k–5k',
  '$5k+': '$5k+',
  'Not sure yet': 'Not sure',
}

function BudgetBar({
  value,
  onChange,
}: {
  value: (typeof BUDGETS)[number] | undefined
  onChange: (v: (typeof BUDGETS)[number] | undefined) => void
}) {
  const reduce = useReducedMotion()
  return (
    <div role="radiogroup" aria-label="Budget" className="grid grid-cols-5 rounded-xl border border-white/[0.08] bg-background/40 p-1">
      {BUDGETS.map((b) => {
        const on = value === b
        return (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={b}
            onClick={() => onChange(on ? undefined : b)}
            className={cn(
              'relative h-9 rounded-lg px-1 text-[12px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary sm:text-[13px]',
              on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {on && (
              <motion.span
                layoutId={reduce ? undefined : 'budget-pick'}
                aria-hidden="true"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg border border-primary/40 bg-primary/[0.12]"
              />
            )}
            <span className="relative whitespace-nowrap">{BUDGET_SHORT[b]}</span>
          </button>
        )
      })}
    </div>
  )
}

function SuccessPanel({ status, onReset }: { status: Extract<Status, { kind: 'sent' }>; onReset: () => void }) {
  return (
    <motion.div
      key="sent"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="flex min-h-[34rem] flex-col items-center justify-center px-6 py-16 text-center"
      role="status"
    >
      <div className="relative grid size-24 place-items-center">
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-primary/40"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: [0.6, 1.5], opacity: [0.8, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
        />
        <span className="absolute inset-2 rounded-full bg-primary/10 shadow-[0_0_60px_-10px_var(--primary)]" />
        <svg viewBox="0 0 52 52" className="relative size-14 text-primary" aria-hidden="true">
          <motion.circle
            cx="26"
            cy="26"
            r="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, ease: EASE }}
          />
          <motion.path
            d="M15 27 l7 7 l15 -16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: 0.55, ease: EASE }}
          />
        </svg>
      </div>
      <h3 className="mt-8 font-display text-3xl font-bold">Message received.</h3>
      <p className="mt-3 max-w-[40ch] text-muted-foreground">
        Thanks for reaching out. I read every message myself and will reply to the email you gave.
      </p>
      <p className="mt-6 rounded-lg border border-border bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-muted-foreground">
        ref <span className="text-primary">{status.ref}</span>
      </p>
      {status.preview && (
        <p className="mt-4 max-w-[46ch] font-mono text-[11px] text-amber-200/80">
          Dev preview: delivery is not configured yet, so the message was logged on the server. Add the
          keys from .env.example to receive real emails.
        </p>
      )}
      <button
        type="button"
        onClick={onReset}
        className="mt-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        Send another message
      </button>
    </motion.div>
  )
}

export function ContactForm() {
  const uid = useId()
  const reduce = useReducedMotion()
  const formRef = useRef<HTMLFormElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [topics, setTopics] = useState<(typeof TOPICS)[number][]>([])
  const [budget, setBudget] = useState<(typeof BUDGETS)[number] | undefined>()
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const dartRef = useRef<DartHandle>(null)
  // The outcome waits here until the paper plane has landed back in its seat.
  const outcome = useRef<Status | null>(null)

  const ids = { name: `${uid}-name`, email: `${uid}-email`, message: `${uid}-message` }
  const sending = status.kind === 'sending'

  const toggleTopic = (t: (typeof TOPICS)[number]) =>
    setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))

  const reset = () => {
    formRef.current?.reset()
    setTopics([])
    setBudget(undefined)
    setMessage('')
    setErrors({})
    setStatus({ kind: 'idle' })
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (sending) return
    const fd = new FormData(e.currentTarget)
    const payload = {
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? '').trim(),
      message,
      topics,
      budget,
      website: String(fd.get('website') ?? ''),
    }

    const { contactSchema } = await import('@/lib/contact-schema')
    const check = contactSchema.safeParse(payload)
    if (!check.success) {
      const next: Errors = {}
      for (const issue of check.error.issues) {
        const k = issue.path[0] as ContactField
        if (k in ids && !next[k]) next[k] = issue.message
      }
      setErrors(next)
      const first = (['name', 'email', 'message'] as const).find((k) => next[k])
      if (first) document.getElementById(ids[first])?.focus()
      return
    }

    setErrors({})
    setStatus({ kind: 'sending' })
    dartRef.current?.play()

    const settle = (next: Status, ok: boolean) => {
      outcome.current = next
      if (dartRef.current) dartRef.current.settle(ok)
      else land(ok)
    }

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        ref?: string
        preview?: boolean
        error?: string
        fields?: Errors
      }
      if (res.ok && data.ok && data.ref) {
        settle({ kind: 'sent', ref: data.ref, preview: data.preview }, true)
        return
      }
      if (data.error === 'invalid' && data.fields) {
        setErrors(data.fields)
        settle({ kind: 'idle' }, false)
        return
      }
      settle(
        {
          kind: 'error',
          message:
            data.error === 'rate_limited'
              ? 'Too many messages in a short time. Please try again in a few minutes.'
              : `The message could not be sent right now. You can email me directly at ${site.email}.`,
        },
        false,
      )
    } catch {
      settle({ kind: 'error', message: `Connection problem. Check your network, or email me directly at ${site.email}.` }, false)
    }
  }

  // Called by the send button once its animation is over.
  const land = (ok: boolean) => {
    const next = outcome.current ?? (ok ? null : { kind: 'idle' as const })
    outcome.current = null
    if (!next) return
    setStatus(next)
    if (next.kind === 'sent') {
      // The success panel is shorter than the form: keep it in view.
      setTimeout(() => rootRef.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }), 380)
    }
  }

  const count = message.trim().length

  return (
    <div ref={rootRef} className="relative scroll-mt-28">
      <AnimatePresence mode="wait" initial={false}>
        {status.kind === 'sent' ? (
          <SuccessPanel status={status} onReset={reset} />
        ) : (
          <motion.form
            key="form"
            ref={formRef}
            onSubmit={onSubmit}
            noValidate
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            aria-busy={sending}
            className={cn('flex flex-col gap-7', sending && 'pointer-events-none')}
          >
            <div>
              <h3 className="font-display text-2xl font-semibold tracking-[-0.01em]">Tell me about your project</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">Name, email and a few lines are enough to start. Budget is optional.</p>
            </div>

            <fieldset>
              <legend className="mb-3 text-sm text-muted-foreground">What are you building?</legend>
              <div className="flex flex-wrap gap-2">
                {TOPICS.map((t) => (
                  <Pill key={t} active={topics.includes(t)} onClick={() => toggleTopic(t)}>
                    {t}
                  </Pill>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={ids.name} label="Your name" error={errors.name}>
                <input
                  id={ids.name}
                  name="name"
                  autoComplete="name"
                  placeholder="Your name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? `${ids.name}-error` : undefined}
                  onChange={() => errors.name && setErrors((e) => ({ ...e, name: undefined }))}
                  className={cn(inputBase, 'h-14 pt-4', errors.name ? 'border-red-400/60' : 'border-border focus:border-primary/60')}
                />
              </Field>
              <Field id={ids.email} label="Email address" error={errors.email}>
                <input
                  id={ids.email}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Email address"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? `${ids.email}-error` : undefined}
                  onChange={() => errors.email && setErrors((e) => ({ ...e, email: undefined }))}
                  className={cn(inputBase, 'h-14 pt-4', errors.email ? 'border-red-400/60' : 'border-border focus:border-primary/60')}
                />
              </Field>
            </div>

            <fieldset>
              <legend className="mb-3 text-sm text-muted-foreground">
                Budget <span className="text-muted-foreground/60">(optional)</span>
              </legend>
              <BudgetBar value={budget} onChange={setBudget} />
            </fieldset>

            <Field
              id={ids.message}
              label="Tell me about the project"
              error={errors.message}
              hint={
                <span
                  className={cn(
                    'ml-auto shrink-0 font-mono text-[11px] tabular-nums',
                    count > MESSAGE_MAX ? 'text-red-300' : count >= MESSAGE_MIN ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {count}/{MESSAGE_MAX}
                </span>
              }
            >
              <textarea
                id={ids.message}
                name="message"
                rows={5}
                value={message}
                placeholder="Tell me about the project"
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? `${ids.message}-error` : undefined}
                onChange={(e) => {
                  setMessage(e.target.value)
                  if (errors.message) setErrors((er) => ({ ...er, message: undefined }))
                }}
                className={cn(
                  inputBase,
                  'min-h-40 resize-y pb-3 pt-7 leading-relaxed',
                  errors.message ? 'border-red-400/60' : 'border-border focus:border-primary/60',
                )}
              />
            </Field>

            {/* Honeypot: hidden from people and assistive tech. */}
            <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
              <label>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            <AnimatePresence>
              {status.kind === 'error' && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2.5 overflow-hidden rounded-xl border border-red-400/30 bg-red-500/[0.07] px-4 py-3 text-sm text-red-200"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {status.message}
                </motion.p>
              )}
            </AnimatePresence>

            <div className="flex flex-col-reverse items-start justify-between gap-5 border-t border-border pt-6 sm:flex-row sm:items-center">
              <p className="max-w-[34ch] text-xs leading-relaxed text-muted-foreground">
                Your details are only used to reply to you. No newsletters, no sharing.
              </p>
              <DartSendButton
                ref={dartRef}
                manual
                label="Send message"
                ariaLabel="Send message"
                sentLabel="Sent"
                sendingLabel="Sending"
                holdMs={1100}
                onDone={land}
                className="shrink-0 self-end sm:self-auto"
              />
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
