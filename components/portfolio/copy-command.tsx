'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

/** A one-line shell command with a copy button. */
export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/30 py-1.5 pl-3.5 pr-1.5 font-mono text-[12px]">
      <span className="select-none text-primary" aria-hidden="true">
        $
      </span>
      <code className="min-w-0 flex-1 truncate text-foreground/80">{command}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command)
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
          } catch {}
        }}
        aria-label={copied ? 'Copied' : 'Copy command'}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-300 hover:bg-white/[0.06] hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </button>
    </div>
  )
}
