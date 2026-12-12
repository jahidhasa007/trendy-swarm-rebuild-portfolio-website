'use client'

import { ArrowDown, ArrowUp, ImageUp, Plus, Trash2, X } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import type { ImageRef } from '@/lib/content-schema'
import { cn } from '@/lib/utils'

/* Small form building blocks for the admin editor, styled with the site's own tokens. */

const inputCls =
  'w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-primary/70 focus:ring-2 focus:ring-primary/20'

export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5 grid gap-5">{children}</div>
    </section>
  )
}

function Label({ htmlFor, label, hint }: { htmlFor?: string; label: string; hint?: string }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-foreground/90">
        {label}
      </label>
      {hint && <span className="text-right text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  )
}

export function TextField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: 'text' | 'email' | 'url'
}) {
  const id = useId()
  return (
    <div>
      <Label htmlFor={id} label={label} hint={hint} />
      <input id={id} type={type} className={inputCls} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId()
  return (
    <div>
      <Label htmlFor={id} label={label} />
      <input
        id={id}
        type="number"
        min={0}
        className={inputCls}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))}
      />
    </div>
  )
}

export function TextArea({
  label,
  hint,
  value,
  onChange,
  rows = 3,
  mono = false,
  placeholder,
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  rows?: number
  /** Code-style text, like a SKILL.md. */
  mono?: boolean
  placeholder?: string
}) {
  const id = useId()
  return (
    <div>
      <Label htmlFor={id} label={label} hint={hint ?? `${value.length.toLocaleString('en-US')} characters`} />
      <textarea
        id={id}
        rows={rows}
        spellCheck={!mono}
        placeholder={placeholder}
        className={cn(inputCls, 'resize-y leading-relaxed', mono && 'font-mono text-[12.5px]')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-white/10 bg-black/20 px-4 py-3">
      <span>
        <span className="block text-[13px] font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-white/15',
        )}
      >
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  )
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div>
      <Label htmlFor={id} label={label} />
      <select id={id} className={inputCls} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-background">
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function move<T>(list: T[], from: number, to: number) {
  const next = list.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function RowTools({
  index,
  length,
  onMove,
  onRemove,
  min,
}: {
  index: number
  length: number
  onMove: (to: number) => void
  onRemove: () => void
  min: number
}) {
  const btn = 'grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-30'
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={btn} aria-label="Move up" disabled={index === 0} onClick={() => onMove(index - 1)}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className={btn} aria-label="Move down" disabled={index === length - 1} onClick={() => onMove(index + 1)}>
        <ArrowDown className="size-4" />
      </button>
      <button type="button" className={cn(btn, 'hover:text-red-300')} aria-label="Remove" disabled={length <= min} onClick={onRemove}>
        <Trash2 className="size-4" />
      </button>
    </div>
  )
}

export function AddButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 self-start rounded-lg border border-dashed border-white/15 px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
    >
      <Plus className="size-4" />
      {children}
    </button>
  )
}

/** A list of one-line strings: add, edit, reorder, remove. */
export function StringList({
  label,
  hint,
  values,
  onChange,
  min = 1,
  max = 12,
  multiline,
  addLabel = 'Add line',
}: {
  label: string
  hint?: string
  values: string[]
  onChange: (v: string[]) => void
  min?: number
  max?: number
  multiline?: boolean
  addLabel?: string
}) {
  return (
    <div>
      <Label label={label} hint={hint} />
      <div className="grid gap-2">
        {values.map((v, i) => (
          <div key={i} className="flex items-start gap-1.5">
            {multiline ? (
              <textarea
                aria-label={`${label} ${i + 1}`}
                rows={3}
                className={cn(inputCls, 'resize-y leading-relaxed')}
                value={v}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ) : (
              <input
                aria-label={`${label} ${i + 1}`}
                className={inputCls}
                value={v}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
            )}
            <RowTools
              index={i}
              length={values.length}
              min={min}
              onMove={(to) => onChange(move(values, i, to))}
              onRemove={() => onChange(values.filter((_, j) => j !== i))}
            />
          </div>
        ))}
        <AddButton disabled={values.length >= max} onClick={() => onChange([...values, ''])}>
          {addLabel}
        </AddButton>
      </div>
    </div>
  )
}

/** A list of objects, each rendered as a card by `render`. */
export function Repeater<T>({
  label,
  items,
  onChange,
  render,
  title,
  create,
  min = 1,
  max = 12,
  addLabel,
}: {
  label?: string
  items: T[]
  onChange: (v: T[]) => void
  render: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode
  title: (item: T, index: number) => string
  create: () => T
  min?: number
  max?: number
  addLabel: string
}) {
  return (
    <div className="grid gap-3">
      {label && <Label label={label} />}
      {items.map((item, i) => (
        <div key={i} className="rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="truncate font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
              {String(i + 1).padStart(2, '0')} · {title(item, i) || 'Untitled'}
            </p>
            <RowTools
              index={i}
              length={items.length}
              min={min}
              onMove={(to) => onChange(move(items, i, to))}
              onRemove={() => onChange(items.filter((_, j) => j !== i))}
            />
          </div>
          <div className="grid gap-4">{render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))), i)}</div>
        </div>
      ))}
      <AddButton disabled={items.length >= max} onClick={() => onChange([...items, create()])}>
        {addLabel}
      </AddButton>
    </div>
  )
}

export type PendingImage = { name: string; data: string; url: string; bytes: number }

/** Shrinks a picked image to at most 1600px on its long side and encodes it as WebP. */
async function prepareImage(file: File, base: string): Promise<PendingImage> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/webp', 0.85),
  )
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png'
  const url = await new Promise<string>((res) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.readAsDataURL(blob)
  })
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'image'
  return { name: `${slug}-${Date.now().toString(36)}.${ext}`, data: url.split(',')[1], url, bytes: blob.size }
}

/** An image slot: preview, upload/replace, remove, alt text and crop position. */
export function ImageField({
  label,
  value,
  onChange,
  base,
  previews,
  onUpload,
  withFit,
}: {
  label: string
  value: ImageRef
  onChange: (v: ImageRef) => void
  /** Used to name uploaded files, e.g. "portrait" or a project slug. */
  base: string
  previews: Record<string, string>
  onUpload: (img: PendingImage) => void
  withFit?: boolean
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const shown = value.src ? (previews[value.src] ?? value.src) : null

  const pick = async (file: File | undefined) => {
    if (!file) return
    setErr('')
    if (!file.type.startsWith('image/')) return setErr('Choose an image file.')
    setBusy(true)
    try {
      const img = await prepareImage(file, base)
      if (img.bytes > 2_400_000) return setErr('That image is still too large after resizing. Try a smaller one.')
      onUpload(img)
      onChange({ ...value, src: `/images/uploads/${img.name}` })
    } catch {
      setErr('Could not read that image.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div>
      <Label label={label} hint={value.hint} />
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
        <div
          className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border border-white/10 bg-black/40"
          style={value.bg ? { background: value.bg } : undefined}
        >
          {shown ? (
            <img
              src={shown}
              alt=""
              className={cn('size-full', value.fit === 'contain' ? 'object-contain' : 'object-cover')}
              style={{ objectPosition: value.position }}
            />
          ) : (
            <span className="px-3 text-center text-xs text-muted-foreground">No image: the site shows its designed stand-in</span>
          )}
        </div>
        <div className="grid content-start gap-3">
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <ImageUp className="size-4" />
              {busy ? 'Preparing…' : value.src ? 'Replace image' : 'Upload image'}
            </button>
            {value.src && (
              <button
                type="button"
                onClick={() => onChange({ ...value, src: null })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-4" />
                Remove
              </button>
            )}
          </div>
          {err && <p className="text-xs text-red-300">{err}</p>}
          <input
            aria-label={`${label} alt text`}
            className={inputCls}
            placeholder="Alt text: what the image shows"
            value={value.alt}
            onChange={(e) => onChange({ ...value, alt: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              aria-label={`${label} focus position`}
              className={inputCls}
              placeholder='Focus, e.g. "50% 30%"'
              value={value.position ?? ''}
              onChange={(e) => onChange({ ...value, position: e.target.value || undefined })}
            />
            {withFit && (
              <select
                aria-label={`${label} fit`}
                className={inputCls}
                value={value.fit ?? 'cover'}
                onChange={(e) => onChange({ ...value, fit: e.target.value === 'contain' ? 'contain' : undefined })}
              >
                <option value="cover" className="bg-background">Fill the frame</option>
                <option value="contain" className="bg-background">Show whole image</option>
              </select>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
