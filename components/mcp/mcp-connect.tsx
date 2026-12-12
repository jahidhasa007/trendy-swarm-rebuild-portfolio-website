'use client'

import { Check, Copy, Plug } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

const TOOLS = [
  { name: 'search_skills', what: 'find skills, agents and commands' },
  { name: 'get_skill', what: 'load one to follow' },
  { name: 'get_project', what: 'a project and its README' },
  { name: 'search_apis', what: 'free APIs by topic, auth, CORS' },
]

type Client = { id: string; label: string; where: string; code: (url: string) => string }
const CLIENTS: Client[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    where: 'Run in a terminal',
    code: (url) => `claude mcp add --transport http skills-universe ${url}`,
  },
  {
    id: 'claude',
    label: 'Claude app',
    where: 'claude.ai or Claude Desktop: Settings › Connectors › Add custom connector, then paste',
    code: (url) => url,
  },
  {
    id: 'cursor',
    label: 'Cursor',
    where: 'Add to ~/.cursor/mcp.json',
    code: (url) => JSON.stringify({ mcpServers: { 'skills-universe': { url } } }, null, 2),
  },
  {
    id: 'other',
    label: 'Other',
    where: 'For clients that only run local (stdio) servers',
    code: (url) => JSON.stringify({ mcpServers: { 'skills-universe': { command: 'npx', args: ['-y', 'mcp-remote', url] } } }, null, 2),
  },
]

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-black/35 p-4 pr-14 font-mono text-[12.5px] leading-relaxed text-foreground/85">
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code)
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
          } catch {}
        }}
        aria-label={copied ? 'Copied' : 'Copy'}
        className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors duration-300 hover:bg-white/[0.06] hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </button>
    </div>
  )
}

/*
 * How to plug this site's MCP server (/api/mcp) into an AI client. The address is this site's own
 * origin, read in the browser, so it is right on localhost, on a Vercel preview and on the domain.
 */
export function McpConnect({ id = 'mcp' }: { id?: string }) {
  const [origin, setOrigin] = useState(process.env.NEXT_PUBLIC_SITE_URL ?? '')
  const [tab, setTab] = useState(CLIENTS[0].id)
  useEffect(() => setOrigin(window.location.origin), [])
  const url = `${origin}/api/mcp`
  const client = CLIENTS.find((c) => c.id === tab) ?? CLIENTS[0]
  const local = /localhost|127\.0\.0\.1/.test(origin)

  return (
    <section id={id} aria-labelledby={`${id}-title`} data-swarm-block className="glass-strong scroll-mt-28 overflow-hidden rounded-3xl">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <p className="flex items-center gap-2 font-mono text-[11px] text-primary">
            <Plug className="size-3.5" aria-hidden="true" />
            mcp server
          </p>
          <h2 id={`${id}-title`} className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.8rem)] font-bold leading-[1.04]">
            Use it all from your AI. <span className="text-muted-foreground">One address, every tool.</span>
          </h2>
          <p className="mt-4 max-w-[46ch] text-pretty text-muted-foreground">
            Connect Claude, Cursor or any MCP client to this site and it can search every skill, agent, command and free API here,
            then load the one it needs. Read-only, no sign-in.
          </p>
          <ul className="mt-6 space-y-2.5">
            {TOOLS.map((t) => (
              <li key={t.name} className="flex items-baseline gap-3 text-sm">
                <code className="shrink-0 rounded-md bg-primary/12 px-1.5 py-0.5 font-mono text-[12px] text-primary">{t.name}</code>
                <span className="text-muted-foreground">{t.what}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <p className="font-mono text-[11px] text-muted-foreground">server address</p>
          <div className="mt-2">
            <CodeBlock code={url} />
          </div>
          {local && (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              This is the local address. Once the site is deployed, this shows the live one.
            </p>
          )}

          <div role="tablist" aria-label="MCP client" className="mt-6 flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-1">
            {CLIENTS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={tab === c.id}
                aria-controls={`${id}-panel`}
                onClick={() => setTab(c.id)}
                className={cn(
                  'relative rounded-lg px-3.5 py-2 font-mono text-[12.5px] transition-colors duration-300',
                  tab === c.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab === c.id && (
                  <motion.span
                    layoutId={`${id}-tab`}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.08]"
                  />
                )}
                <span className="relative">{c.label}</span>
              </button>
            ))}
          </div>
          <div id={`${id}-panel`} role="tabpanel" className="mt-3">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={client.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="mb-2 text-sm text-muted-foreground">{client.where}</p>
                <CodeBlock code={client.code(url)} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
