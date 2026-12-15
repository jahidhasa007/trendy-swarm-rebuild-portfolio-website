'use client'

import { ArrowUpRight, Check, CircleAlert, LoaderCircle, LogOut, RotateCcw, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  ImageField,
  NumberField,
  Repeater,
  Section,
  Select,
  StringList,
  TextArea,
  TextField,
  Toggle,
  type PendingImage,
} from '@/components/admin/fields'
import { InboxPanel, useInbox } from '@/components/admin/inbox'
import { MyApisPanel, MySkillsPanel } from '@/components/admin/library-editor'
import { LAB_PHASES, SERVICE_ICONS, contentSchema, type Project, type SiteContent } from '@/lib/content-schema'
import { type Library, librarySchema } from '@/lib/library-schema'
import { cn } from '@/lib/utils'

type Mode = 'github' | 'local' | 'none'
type Tab = 'intro' | 'projects' | 'links' | 'services' | 'apis' | 'skills' | 'inbox'
type Issue = { path: string; message: string }
type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; commitUrl?: string }
  | { kind: 'invalid'; issues: Issue[] }
  | { kind: 'conflict' }
  | { kind: 'error'; message: string }

const TABS: { id: Tab; label: string }[] = [
  { id: 'intro', label: 'Intro & about' },
  { id: 'projects', label: 'Projects' },
  { id: 'links', label: 'Links & contacts' },
  { id: 'services', label: 'Services & lab' },
  { id: 'apis', label: 'My APIs' },
  { id: 'skills', label: 'My skills' },
  { id: 'inbox', label: 'Inbox' },
]

const ICON_LABELS: Record<(typeof SERVICE_ICONS)[number], string> = {
  globe: 'Globe (web)',
  bag: 'Bag (e-commerce)',
  cpu: 'Chip (AI, shown first)',
  bot: 'Robot (agents)',
  flask: 'Flask (experiments)',
}

/** Which tab a validation error belongs to, from its path. */
function tabFor(path: string): Tab {
  if (path.startsWith('library.apis')) return 'apis'
  if (path.startsWith('library.skills')) return 'skills'
  if (path.startsWith('projects')) return 'projects'
  if (/^site\.(links|email|socials|credit)/.test(path)) return 'links'
  if (/^(site\.(services|tech)|lab|moreWork)/.test(path)) return 'services'
  return 'intro'
}

function readable(path: string) {
  return path
    .replace(/^library\./, '')
    .split('.')
    .map((p) => (/^\d+$/.test(p) ? `#${Number(p) + 1}` : p.replace(/([A-Z])/g, ' $1').toLowerCase()))
    .join(' › ')
}

function newProject(n: number): Project {
  return {
    slug: `project-${n}`,
    title: 'New project',
    kind: 'Website',
    description: 'What it is, who it is for and what it does well.',
    highlights: ['First highlight'],
    tech: ['Next.js'],
    link: 'https://',
    callout: { label: 'status', value: 'Live' },
    image: { src: null, alt: '', hint: 'Screenshot, 16:10' },
  }
}

export function AdminEditor({
  initial,
  version,
  mode,
  library,
  libraryVersion,
}: {
  initial: SiteContent
  version: string | null
  mode: Mode
  library: Library
  libraryVersion: string | null
}) {
  const [c, setC] = useState(initial)
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial))
  const [base, setBase] = useState(version)
  // My APIs and skills: their own file (content/library.json), saved with the same button.
  const [lib, setLib] = useState(library)
  const [libSavedJson, setLibSavedJson] = useState(() => JSON.stringify(library))
  const [libBase, setLibBase] = useState(libraryVersion)
  const [tab, setTab] = useState<Tab>('intro')
  const [pending, setPending] = useState<Record<string, PendingImage>>({})
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const inbox = useInbox()

  const siteDirty = useMemo(() => JSON.stringify(c) !== savedJson, [c, savedJson])
  const libDirty = useMemo(() => JSON.stringify(lib) !== libSavedJson, [lib, libSavedJson])
  const dirty = siteDirty || libDirty
  const canSave = mode !== 'none' && base !== null && libBase !== null
  const savedSlugs = useMemo(() => new Set((JSON.parse(libSavedJson) as Library).skills.map((s) => s.slug)), [libSavedJson])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const site = c.site
  const setSite = (patch: Partial<SiteContent['site']>) => setC((x) => ({ ...x, site: { ...x.site, ...patch } }))
  const setLab = (patch: Partial<SiteContent['lab']>) => setC((x) => ({ ...x, lab: { ...x.lab, ...patch } }))
  const setCommands = (patch: Partial<SiteContent['lab']['commands']>) =>
    setC((x) => ({ ...x, lab: { ...x.lab, commands: { ...x.lab.commands, ...patch } } }))
  const game = c.moreWork[0]
  const setGame = (patch: Partial<SiteContent['moreWork'][number]>) => setC((x) => ({ ...x, moreWork: [{ ...x.moreWork[0], ...patch }] }))

  const onUpload = (img: PendingImage) => {
    setPending((p) => ({ ...p, [img.name]: img }))
    setPreviews((p) => ({ ...p, [`/images/uploads/${img.name}`]: img.url }))
  }
  const img = { previews, onUpload }

  const save = async () => {
    const check = contentSchema.safeParse(c)
    const libCheck = librarySchema.safeParse(lib)
    const issues = [
      ...(check.success ? [] : check.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))),
      ...(libCheck.success ? [] : libCheck.error.issues.map((i) => ({ path: ['library', ...i.path].join('.'), message: i.message }))),
    ]
    if (!check.success || !libCheck.success) {
      setStatus({ kind: 'invalid', issues })
      setTab(tabFor(issues[0].path))
      return
    }
    // Only the files that changed are sent, so a library edit can't clash with a content edit elsewhere.
    const sendSite = siteDirty || Object.keys(pending).length > 0
    const json = JSON.stringify(check.data)
    const uploads = sendSite
      ? Object.values(pending)
          .filter((p) => json.includes(`/images/uploads/${p.name}`))
          .map(({ name, data }) => ({ name, data }))
      : []
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(sendSite ? { content: check.data, version: base } : {}),
          ...(libDirty ? { library: libCheck.data, libraryVersion: libBase } : {}),
          uploads,
        }),
      })
      const out = await res.json().catch(() => ({}))
      if (res.ok && out.ok) {
        if (sendSite) {
          setC(check.data)
          setSavedJson(JSON.stringify(check.data))
          setBase(out.version)
          setPending({})
        }
        if (libDirty) {
          setLib(libCheck.data)
          setLibSavedJson(JSON.stringify(libCheck.data))
          setLibBase(out.libraryVersion)
        }
        setStatus({ kind: 'saved', commitUrl: out.commitUrl })
      } else if (res.status === 409) setStatus({ kind: 'conflict' })
      else if (res.status === 422) setStatus({ kind: 'invalid', issues: out.issues ?? [] })
      else if (res.status === 401) setStatus({ kind: 'error', message: 'Your session ended. Reload the page and log in again (copy anything you typed first).' })
      else setStatus({ kind: 'error', message: 'Saving failed. Check the GitHub token and try again.' })
    } catch {
      setStatus({ kind: 'error', message: 'Could not reach the server. Check your connection and try again.' })
    }
  }

  const logout = async () => {
    if (dirty && !confirm('You have unsaved changes. Log out anyway?')) return
    await fetch('/api/admin/logout', { method: 'POST' })
    location.reload()
  }

  const undoAll = () => {
    if (!confirm('Discard all unsaved changes?')) return
    setC(JSON.parse(savedJson))
    setLib(JSON.parse(libSavedJson))
    setPending({})
    setStatus({ kind: 'idle' })
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-5 py-3">
          <div className="mr-auto flex items-center gap-3">
            <span className="font-display text-lg font-bold tracking-[0.06em]">{site.handle}</span>
            <span className="rounded-md border border-white/10 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
              admin · {mode === 'github' ? 'saves to GitHub' : mode === 'local' ? 'saves locally' : 'read only'}
            </span>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            View site <ArrowUpRight className="size-3.5" />
          </a>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <LogOut className="size-3.5" /> Log out
          </button>
          {dirty && (
            <button
              type="button"
              onClick={undoAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <RotateCcw className="size-3.5" /> Discard
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={!dirty || !canSave || status.kind === 'saving'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {status.kind === 'saving' ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
            {status.kind === 'saving' ? 'Saving…' : 'Save changes'}
          </button>
        </div>

        <nav aria-label="Sections" className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-5 pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-lg px-3 py-1.5 text-[13px] transition-colors',
                tab === t.id ? 'bg-white/10 text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              {t.id === 'inbox' && inbox.unread > 0 && (
                <span className="ml-1.5 rounded-full bg-primary px-1.5 py-px font-mono text-[10.5px] font-semibold tabular-nums text-primary-foreground">
                  {inbox.unread}
                  <span className="sr-only"> new</span>
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto grid max-w-5xl gap-5 px-5 py-6 pb-24">
        {tab !== 'inbox' && (
          <StatusBanner status={status} mode={mode} dirty={dirty} canSave={canSave} onJump={(p) => setTab(tabFor(p))} />
        )}

        {tab === 'inbox' && <InboxPanel inbox={inbox} mode={mode} />}
        {tab === 'apis' && <MyApisPanel apis={lib.apis} onChange={(apis) => setLib((x) => ({ ...x, apis }))} />}
        {tab === 'skills' && (
          <MySkillsPanel skills={lib.skills} saved={savedSlugs} onChange={(skills) => setLib((x) => ({ ...x, skills }))} />
        )}

        {tab === 'intro' && (
          <>
            <Section title="Hero" description="The first screen: name, headline, intro and the rotating role.">
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Handle (logo)" hint="max 12" value={site.handle} onChange={(v) => setSite({ handle: v })} />
                <TextField label="Full name" value={site.fullName} onChange={(v) => setSite({ fullName: v })} />
                <TextField label="Alias" value={site.alias} onChange={(v) => setSite({ alias: v })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Headline, line 1" value={site.headline[0]} onChange={(v) => setSite({ headline: [v, site.headline[1]] })} />
                <TextField label="Headline, line 2 (coloured)" value={site.headline[1]} onChange={(v) => setSite({ headline: [site.headline[0], v] })} />
              </div>
              <TextArea label="Intro" value={site.intro} onChange={(v) => setSite({ intro: v })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Location" value={site.location} onChange={(v) => setSite({ location: v })} />
                <TextField
                  label="Time zone"
                  hint='For the local time by the contact form, like "Asia/Dhaka"'
                  value={site.timeZone}
                  onChange={(v) => setSite({ timeZone: v })}
                />
                <Toggle
                  label="Available for new projects"
                  hint="Changes the status line in the hero and contact sections"
                  checked={site.available}
                  onChange={(v) => setSite({ available: v })}
                />
              </div>
              <StringList label="Roles" hint="Typed out one by one in the hero" values={site.roles} onChange={(v) => setSite({ roles: v })} max={8} addLabel="Add role" />
            </Section>

            <Section title="Stats" description="The three numbers under the portrait.">
              {site.stats.map((s, i) => (
                <div key={i} className="grid gap-3 sm:grid-cols-[8rem_6rem_1fr]">
                  <NumberField label={`Number ${i + 1}`} value={s.value} onChange={(v) => setSite({ stats: site.stats.map((x, j) => (j === i ? { ...x, value: v } : x)) })} />
                  <TextField label="Suffix" hint="e.g. + or %" value={s.suffix} onChange={(v) => setSite({ stats: site.stats.map((x, j) => (j === i ? { ...x, suffix: v } : x)) })} />
                  <TextField label="Label" value={s.label} onChange={(v) => setSite({ stats: site.stats.map((x, j) => (j === i ? { ...x, label: v } : x)) })} />
                </div>
              ))}
            </Section>

            <Section title="Portrait">
              <ImageField label="Portrait" base="portrait" value={site.portrait} onChange={(v) => setSite({ portrait: v })} {...img} />
            </Section>

            <Section title="Portrait card" description="Shown when a visitor clicks the glass portrait and it breaks.">
              <TextField label="Heading" value={site.card.heading} onChange={(v) => setSite({ card: { ...site.card, heading: v } })} />
              <Repeater
                items={site.card.terms}
                onChange={(terms) => setSite({ card: { ...site.card, terms } })}
                title={(t) => t.term}
                create={() => ({ term: 'Term', body: 'One short line.' })}
                max={6}
                addLabel="Add term"
                render={(t, update) => (
                  <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                    <TextField label="Term" hint="max 24" value={t.term} onChange={(v) => update({ term: v })} />
                    <TextField label="Line" hint="max 140" value={t.body} onChange={(v) => update({ body: v })} />
                  </div>
                )}
              />
            </Section>

            <Section title="Workspace photo">
              <ImageField label="Workspace (About section)" base="workspace" value={site.workspace} onChange={(v) => setSite({ workspace: v })} {...img} />
            </Section>

            <Section title="About">
              <StringList label="Bio paragraphs" values={site.bio} onChange={(v) => setSite({ bio: v })} multiline max={6} addLabel="Add paragraph" />
              <StringList label="Philosophy words" values={site.philosophy} onChange={(v) => setSite({ philosophy: v })} max={6} addLabel="Add word" />
              <TextArea label="Philosophy line" value={site.philosophyBody} onChange={(v) => setSite({ philosophyBody: v })} />
              <TextArea label="Beyond work" value={site.beyond} onChange={(v) => setSite({ beyond: v })} />
            </Section>
          </>
        )}

        {tab === 'projects' && (
          <Section title="Work" description="The project cards, in this order. Each needs a screenshot or keeps a designed stand-in.">
            <Repeater
              items={c.projects}
              onChange={(v) => setC((x) => ({ ...x, projects: v }))}
              title={(p) => p.title}
              create={() => newProject(c.projects.length + 1)}
              max={12}
              addLabel="Add project"
              render={(p, update) => (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Title" value={p.title} onChange={(v) => update({ title: v })} />
                    <TextField label="Kind" hint='e.g. "Restaurant website"' value={p.kind} onChange={(v) => update({ kind: v })} />
                  </div>
                  <TextArea label="Description" value={p.description} onChange={(v) => update({ description: v })} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Live link" type="url" value={p.link} onChange={(v) => update({ link: v })} />
                    <TextField label="Slug" hint="lowercase-with-dashes, unique" value={p.slug} onChange={(v) => update({ slug: v })} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Callout label" hint='e.g. "status"' value={p.callout.label} onChange={(v) => update({ callout: { ...p.callout, label: v } })} />
                    <TextField label="Callout value" value={p.callout.value} onChange={(v) => update({ callout: { ...p.callout, value: v } })} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <StringList label="Highlights" values={p.highlights} onChange={(v) => update({ highlights: v })} max={6} addLabel="Add highlight" />
                    <StringList label="Tech" values={p.tech} onChange={(v) => update({ tech: v })} max={8} addLabel="Add tech" />
                  </div>
                  <ImageField label="Screenshot" base={p.slug} withFit value={p.image} onChange={(v) => update({ image: v })} {...img} />
                  {p.image.fit === 'contain' && (
                    <TextField
                      label="Background behind the image"
                      hint="hex colour matching the image edges"
                      value={p.image.bg ?? ''}
                      onChange={(v) => update({ image: { ...p.image, bg: v || undefined } })}
                    />
                  )}
                </>
              )}
            />
          </Section>
        )}

        {tab === 'links' && (
          <>
            <Section title="Contact">
              <TextField label="Email" type="email" value={site.email} onChange={(v) => setSite({ email: v })} />
              <Repeater
                label="Contact channels"
                items={site.socials}
                onChange={(v) => setSite({ socials: v })}
                title={(s) => s.label}
                create={() => ({ label: 'New channel', value: '', href: 'https://' })}
                max={8}
                addLabel="Add channel"
                render={(s, update) => (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <TextField label="Label" hint="Email, WhatsApp and Facebook get their own icon" value={s.label} onChange={(v) => update({ label: v })} />
                    <TextField label="Shown as" value={s.value} onChange={(v) => update({ value: v })} />
                    <TextField label="Link" hint="https://, mailto: or tel:" value={s.href} onChange={(v) => update({ href: v })} />
                  </div>
                )}
              />
            </Section>
            <Section title="Profiles">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="GitHub username" hint="Used to list your live repos" value={site.links.githubUser} onChange={(v) => setSite({ links: { ...site.links, githubUser: v } })} />
                <TextField label="GitHub link" type="url" value={site.links.github} onChange={(v) => setSite({ links: { ...site.links, github: v } })} />
              </div>
              <TextField label="Skills library link" type="url" value={site.links.skills} onChange={(v) => setSite({ links: { ...site.links, skills: v } })} />
            </Section>
            <Section title="Footer credit" description='"Designed & built by …" at the very bottom.'>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Name" value={site.credit.label} onChange={(v) => setSite({ credit: { ...site.credit, label: v } })} />
                <TextField label="Link" type="url" value={site.credit.href} onChange={(v) => setSite({ credit: { ...site.credit, href: v } })} />
              </div>
            </Section>
          </>
        )}

        {tab === 'services' && (
          <>
            <Section title="Services" description="Each service uses a different icon; the chip (AI) one is shown first.">
              <Repeater
                items={site.services}
                onChange={(v) => setSite({ services: v })}
                title={(s) => s.title}
                create={() => ({
                  title: 'New service',
                  body: 'What you do and an example.',
                  icon: SERVICE_ICONS.find((i) => !site.services.some((s) => s.icon === i)) ?? 'globe',
                })}
                max={SERVICE_ICONS.length}
                addLabel="Add service"
                render={(s, update) => (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField label="Title" value={s.title} onChange={(v) => update({ title: v })} />
                      <Select
                        label="Icon"
                        value={s.icon}
                        options={SERVICE_ICONS.map((i) => ({ value: i, label: ICON_LABELS[i] }))}
                        onChange={(v) => update({ icon: v })}
                      />
                    </div>
                    <TextArea label="Description" value={s.body} onChange={(v) => update({ body: v })} rows={2} />
                  </>
                )}
              />
            </Section>

            <Section title="Tech stack" description="The scrolling logo strip. Icons come from simpleicons.org by slug.">
              <Repeater
                items={site.tech}
                onChange={(v) => setSite({ tech: v })}
                title={(t) => t.name}
                create={() => ({ name: 'New tool', icon: 'github' })}
                max={30}
                addLabel="Add tool"
                render={(t, update) => (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Name" value={t.name} onChange={(v) => update({ name: v })} />
                    <TextField label="Icon slug" hint='e.g. "nextdotjs"' value={t.icon} onChange={(v) => update({ icon: v })} />
                  </div>
                )}
              />
            </Section>

            <Section title="Lab" description="The agent lab: card text and the terminal's commands.">
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Agent name" value={c.lab.title} onChange={(v) => setLab({ title: v })} />
                <TextField label="Kind" value={c.lab.kind} onChange={(v) => setLab({ kind: v })} />
                <TextField label="Status" value={c.lab.status} onChange={(v) => setLab({ status: v })} />
              </div>
              <TextArea label="Description" value={c.lab.description} onChange={(v) => setLab({ description: v })} />
              <StringList label="status (terminal)" values={c.lab.commands.status} onChange={(v) => setCommands({ status: v })} max={8} />
              <div>
                <p className="mb-1.5 text-[13px] font-medium">architecture (one note per phase)</p>
                <div className="grid gap-2">
                  {LAB_PHASES.map((phase, i) => {
                    const note = (c.lab.commands.architecture[i] ?? '').split('->').slice(1).join('->').trim()
                    return (
                      <TextField
                        key={phase}
                        label={phase}
                        value={note}
                        onChange={(v) =>
                          setCommands({
                            architecture: LAB_PHASES.map((p, j) =>
                              j === i ? `${p.padEnd(9)} -> ${v}` : (c.lab.commands.architecture[j] ?? `${p.padEnd(9)} -> `),
                            ),
                          })
                        }
                      />
                    )
                  })}
                </div>
              </div>
              <Roadmap lines={c.lab.commands.roadmap} onChange={(v) => setCommands({ roadmap: v })} />
              <StringList label="whoami (terminal)" values={c.lab.commands.whoami} onChange={(v) => setCommands({ whoami: v })} max={6} />
            </Section>

            <Section title="Side project" description="The playable game card.">
              <TextField label="Title" value={game.title} onChange={(v) => setGame({ title: v })} />
              <TextArea label="Description" value={game.description} onChange={(v) => setGame({ description: v })} />
              <ImageField label="Image" base="game" value={game.image} onChange={(v) => setGame({ image: v })} {...img} />
              <TextField label="Preview heading" hint="Beside the game clip" value={game.preview.heading} onChange={(v) => setGame({ preview: { ...game.preview, heading: v } })} />
              <TextArea label="Preview text" value={game.preview.body} onChange={(v) => setGame({ preview: { ...game.preview, body: v } })} rows={2} />
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Status" value={game.preview.status} onChange={(v) => setGame({ preview: { ...game.preview, status: v } })} />
                <TextField label="Goal" value={game.preview.goal} onChange={(v) => setGame({ preview: { ...game.preview, goal: v } })} />
                <TextField label="Setting" value={game.preview.setting} onChange={(v) => setGame({ preview: { ...game.preview, setting: v } })} />
              </div>
            </Section>
          </>
        )}
      </main>
    </div>
  )
}

/** Roadmap lines are stored as "[x] label" / "[ ] label"; edited here as a checkbox and a label. */
function Roadmap({ lines, onChange }: { lines: string[]; onChange: (v: string[]) => void }) {
  const rows = lines.map((l) => ({ done: l.startsWith('[x]'), label: l.replace(/^\[( |x)\]\s?/, '') }))
  const write = (next: { done: boolean; label: string }[]) => onChange(next.map((r) => `[${r.done ? 'x' : ' '}] ${r.label}`))
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">Roadmap</p>
      <div className="grid gap-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Roadmap ${i + 1} done`}
              checked={r.done}
              onChange={(e) => write(rows.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))}
              className="size-4 accent-[var(--primary)]"
            />
            <input
              aria-label={`Roadmap ${i + 1}`}
              value={r.label}
              onChange={(e) => write(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-primary/70"
            />
            <button
              type="button"
              disabled={rows.length <= 1}
              onClick={() => write(rows.filter((_, j) => j !== i))}
              className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-red-300 disabled:opacity-30"
            >
              Remove
            </button>
          </div>
        ))}
        {rows.length < 8 && (
          <button
            type="button"
            onClick={() => write([...rows, { done: false, label: 'Next step' }])}
            className="self-start rounded-lg border border-dashed border-white/15 px-3 py-2 text-[13px] text-muted-foreground hover:text-foreground"
          >
            + Add step
          </button>
        )}
      </div>
    </div>
  )
}

function StatusBanner({
  status,
  mode,
  dirty,
  canSave,
  onJump,
}: {
  status: Status
  mode: Mode
  dirty: boolean
  canSave: boolean
  onJump: (path: string) => void
}) {
  if (!canSave)
    return (
      <Banner tone="warn" title="Saving is not set up yet">
        Add <code className="font-mono">GITHUB_TOKEN</code> to the site&apos;s environment variables in Vercel, then redeploy. Until then you can look but not save.
      </Banner>
    )
  if (status.kind === 'saved' && !dirty)
    return (
      <Banner tone="ok" title="Saved">
        {mode === 'github' ? (
          <>
            Committed to GitHub. Vercel will put it live in about 1–2 minutes.{' '}
            {status.commitUrl && (
              <a href={status.commitUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                View the commit
              </a>
            )}
          </>
        ) : (
          'Written to the content files. The dev server reloads the site.'
        )}
      </Banner>
    )
  if (status.kind === 'invalid')
    return (
      <Banner tone="error" title="Fix these before saving">
        <ul className="mt-1 grid gap-1">
          {status.issues.slice(0, 12).map((i, k) => (
            <li key={k}>
              <button type="button" onClick={() => onJump(i.path)} className="text-left underline-offset-4 hover:underline">
                <span className="font-mono text-xs opacity-80">{readable(i.path)}</span>: {i.message}
              </button>
            </li>
          ))}
        </ul>
      </Banner>
    )
  if (status.kind === 'conflict')
    return (
      <Banner tone="error" title="The site content changed since you opened this page">
        Someone (or another tab) saved newer content. Copy anything you need, then reload to get the latest version.
      </Banner>
    )
  if (status.kind === 'error')
    return (
      <Banner tone="error" title="Not saved">
        {status.message}
      </Banner>
    )
  return null
}

function Banner({ tone, title, children }: { tone: 'ok' | 'warn' | 'error'; title: string; children: React.ReactNode }) {
  const Icon = tone === 'ok' ? Check : CircleAlert
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-xl border px-4 py-3 text-sm',
        tone === 'ok' && 'border-primary/30 bg-primary/10',
        tone === 'warn' && 'border-amber-300/30 bg-amber-300/10',
        tone === 'error' && 'border-red-400/30 bg-red-400/10',
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone === 'ok' ? 'text-primary' : tone === 'warn' ? 'text-amber-300' : 'text-red-300')} />
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 text-muted-foreground">{children}</div>
      </div>
    </div>
  )
}
