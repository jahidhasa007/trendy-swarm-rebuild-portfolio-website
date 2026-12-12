'use client'

import { ArrowUpRight } from 'lucide-react'
import { Repeater, Section, Select, TextArea, TextField } from '@/components/admin/fields'
import {
  API_AUTHS,
  API_CATEGORY_OPTIONS,
  API_CORS,
  SKILL_KINDS,
  type MyApi,
  type MySkill,
} from '@/lib/library-schema'

/*
 * The "My APIs" and "My skills" tabs of the admin panel. Both edit content/library.json; the top
 * bar's Save button commits it with any other changes.
 */

const AUTH_LABELS: Record<(typeof API_AUTHS)[number], string> = { '': 'No key', apiKey: 'API key', OAuth: 'OAuth' }
const KIND_LABELS: Record<(typeof SKILL_KINDS)[number], string> = {
  skill: 'Skill (SKILL.md)',
  agent: 'Agent',
  command: 'Slash command',
}

const SKILL_TEMPLATE = `# My skill

What this skill is for, in a sentence or two.

## When to use it

- When the user asks for …

## Steps

1. …
2. …
`

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>
}

export function MyApisPanel({ apis, onChange }: { apis: MyApi[]; onChange: (v: MyApi[]) => void }) {
  return (
    <Section
      title="My APIs"
      description="APIs you add here show first in their category on /apis and in the MCP server's search_apis, marked as yours. They go live with the next deploy, 1–2 minutes after saving."
    >
      {apis.length === 0 && <Empty>No APIs of your own yet. Add one below.</Empty>}
      <Repeater
        items={apis}
        onChange={onChange}
        title={(a) => a.name}
        create={(): MyApi => ({ name: 'New API', url: 'https://', description: '', category: 'development', auth: '', cors: 'Unknown' })}
        min={0}
        max={300}
        addLabel="Add API"
        render={(a, update) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name" hint="max 80" value={a.name} onChange={(v) => update({ name: v })} />
              <TextField label="Docs link" type="url" hint="https://…" value={a.url} onChange={(v) => update({ url: v })} />
            </div>
            <TextArea label="What it does" hint={`${a.description.length}/200`} value={a.description} onChange={(v) => update({ description: v })} rows={2} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Select label="Category" value={a.category} options={API_CATEGORY_OPTIONS} onChange={(v) => update({ category: v })} />
              <Select
                label="Auth"
                value={a.auth}
                options={API_AUTHS.map((x) => ({ value: x, label: AUTH_LABELS[x] }))}
                onChange={(v) => update({ auth: v })}
              />
              <Select label="CORS (calls from a browser)" value={a.cors} options={API_CORS.map((x) => ({ value: x, label: x }))} onChange={(v) => update({ cors: v })} />
            </div>
          </>
        )}
      />
    </Section>
  )
}

export function MySkillsPanel({ skills, saved, onChange }: { skills: MySkill[]; saved: Set<string>; onChange: (v: MySkill[]) => void }) {
  return (
    <Section
      title="My skills"
      description="Your own skills, agents and commands. They show on /skills, can be read at /skills/mine/<name>, and load in the MCP server's get_skill. They go live with the next deploy, 1–2 minutes after saving."
    >
      {skills.length === 0 && <Empty>No skills of your own yet. Add one below, or paste a SKILL.md you already have.</Empty>}
      <Repeater
        items={skills}
        onChange={onChange}
        title={(s) => `${s.slug} · ${s.kind}`}
        create={(): MySkill => ({ slug: `my-skill-${skills.length + 1}`, kind: 'skill', description: '', body: SKILL_TEMPLATE })}
        min={0}
        max={60}
        addLabel="Add skill"
        render={(s, update) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name" hint="lowercase-with-dashes, unique" value={s.slug} onChange={(v) => update({ slug: v.toLowerCase() })} />
              <Select label="Type" value={s.kind} options={SKILL_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))} onChange={(v) => update({ kind: v })} />
            </div>
            <TextArea
              label="Description"
              hint={`${s.description.length}/400 · tells an agent when to use it`}
              value={s.description}
              onChange={(v) => update({ description: v })}
              rows={2}
            />
            <TextArea
              label="File"
              hint={`${s.body.length.toLocaleString('en-US')}/60,000 · Markdown; frontmatter is added if missing`}
              value={s.body}
              onChange={(v) => update({ body: v })}
              rows={14}
              mono
            />
            {saved.has(s.slug) && (
              <a
                href={`/skills/mine/${s.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 self-start text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Open the live file <ArrowUpRight className="size-3.5" />
              </a>
            )}
          </>
        )}
      />
    </Section>
  )
}
