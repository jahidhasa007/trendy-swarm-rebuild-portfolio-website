import { ArrowRight, ArrowUpRight, GitFork, Scale, Star, Webhook } from 'lucide-react'
import Link from 'next/link'
import { CopyCommand } from '@/components/portfolio/copy-command'
import { RepoExplorer } from '@/components/portfolio/repo-explorer'
import { SkillsOrbit } from '@/components/visuals/skills-orbit'
import { GithubMark } from '@/components/ui/github-mark'
import { getGithub, type Repo } from '@/lib/github'
import { site } from '@/lib/site'
import apiMeta from '@/lib/public-apis-meta.json'
import { ALL_PROJECTS, API_CATEGORIES, API_TOTAL, REPO_SHELVES, SKILLS_REPO } from '@/lib/skills-repo'

/* The eight biggest API categories, linked straight into the directory. */
const TOP_APIS = [...apiMeta.categories].sort((a, b) => b.count - a.count).slice(0, 8)

const FOLDERS = REPO_SHELVES.reduce((n, s) => n + s.projects.length, 0)

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function RepoRow({ repo }: { repo: Repo }) {
  return (
    <li>
      <a
        href={repo.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group/repo -mx-3 block rounded-xl px-3 py-3 transition-colors duration-300 hover:bg-white/[0.04]"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="truncate font-mono text-sm text-foreground">
            <span className="text-muted-foreground">{site.links.githubUser}/</span>
            {repo.name}
          </span>
          <ArrowUpRight
            className="size-4 shrink-0 text-muted-foreground transition-[transform,color] duration-300 group-hover/repo:-translate-y-0.5 group-hover/repo:translate-x-0.5 group-hover/repo:text-primary"
            aria-hidden="true"
          />
        </span>
        {repo.description && (
          <span className="mt-1.5 line-clamp-2 block max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
            {repo.description}
          </span>
        )}
        <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
          {repo.language && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              {repo.language}
            </span>
          )}
          {repo.stars >= 10 && (
            <span className="flex items-center gap-1">
              <Star className="size-3" aria-hidden="true" />
              {repo.stars}
            </span>
          )}
          {repo.forks > 0 && (
            <span className="flex items-center gap-1">
              <GitFork className="size-3" aria-hidden="true" />
              {repo.forks}
            </span>
          )}
          {repo.pushedAt && <span>Updated {dateFmt.format(new Date(repo.pushedAt))}</span>}
        </span>
      </a>
    </li>
  )
}

export async function OpenSource() {
  const gh = await getGithub(site.links.githubUser)
  // If GitHub does not answer (or rate-limits us), fall back to what we know about the main repo.
  const fallback: Repo = {
    name: SKILLS_REPO.name,
    description: SKILLS_REPO.summary,
    url: SKILLS_REPO.url,
    homepage: site.links.skills,
    language: SKILLS_REPO.language,
    stars: 0,
    forks: 0,
    topics: [],
    pushedAt: '',
  }
  const repos = gh?.repos.length ? gh.repos.slice(0, 3) : [fallback]
  const main = repos.find((r) => r.name === SKILLS_REPO.name) ?? fallback

  return (
    <section id="open-source" className="mx-auto max-w-7xl px-5 py-20 sm:py-28 lg:px-10">
      <h2 className="max-w-4xl text-balance font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.015em]">
        Open source. <span className="text-muted-foreground">The skills and tools I build with, shared.</span>
      </h2>

      {/* The main repo, as a window onto its file tree. */}
      <div data-swarm-block className="glass-strong mt-14 overflow-hidden rounded-3xl">
        <div className="flex flex-col gap-4 border-b border-white/[0.06] px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-white/15" />
              <span className="size-2.5 rounded-full bg-white/15" />
              <span className="size-2.5 rounded-full bg-primary/80" />
            </span>
            <a
              href={main.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group/rn flex min-w-0 items-center gap-2 font-mono text-sm transition-colors hover:text-primary"
            >
              <GithubMark className="size-4 shrink-0" />
              <span className="truncate">
                <span className="hidden text-muted-foreground sm:inline">{SKILLS_REPO.owner} / </span>
                <span className="font-semibold">{SKILLS_REPO.name}</span>
              </span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              {main.language ?? SKILLS_REPO.language}
            </span>
            <span className="flex items-center gap-1">
              <Scale className="size-3" aria-hidden="true" />
              {SKILLS_REPO.license}
            </span>
            {main.stars >= 10 && (
              <span className="flex items-center gap-1">
                <Star className="size-3" aria-hidden="true" />
                {main.stars}
              </span>
            )}
            {main.pushedAt && <span>Updated {dateFmt.format(new Date(main.pushedAt))}</span>}
          </div>
        </div>

        <div className="grid gap-6 border-b border-white/[0.06] px-5 py-6 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="font-display text-2xl font-bold sm:text-3xl">{SKILLS_REPO.tagline}</p>
            <p className="mt-2 max-w-[70ch] text-pretty text-muted-foreground">{SKILLS_REPO.summary}</p>
          </div>
          <dl className="grid grid-cols-3 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-8">
            {SKILLS_REPO.glance.map((g) => (
              <div key={g.label}>
                <dt className="sr-only">{g.label}</dt>
                <dd className="font-display text-2xl font-bold tabular-nums">{g.value}</dd>
                <dd className="font-mono text-[11px] text-muted-foreground">{g.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <RepoExplorer />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Skills library */}
        <a
          href="/skills"
          data-swarm-block
          className="glass-strong group/sk relative flex flex-col overflow-hidden rounded-3xl p-6 transition-[border-color,transform] duration-500 hover:-translate-y-0.5 sm:p-8 lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" aria-hidden="true" />
                {site.handle.toLowerCase()} / skills
              </p>
              <h3 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Claude Skills Universe</h3>
              <p className="mt-3 max-w-[44ch] text-muted-foreground">
                A curated library of skills, agents and design systems for building with Claude. Browse by shelf, copy what you
                need.
              </p>
            </div>
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 text-muted-foreground transition-[color,border-color,transform] duration-300 group-hover/sk:translate-x-0.5 group-hover/sk:border-primary/50 group-hover/sk:text-primary">
              <ArrowRight className="size-5" aria-hidden="true" />
            </span>
          </div>

          <div className="my-6 flex-1 sm:my-8">
            <SkillsOrbit />
          </div>

          <p className="flex items-center justify-between border-t border-white/[0.07] pt-5 text-sm">
            <span className="text-muted-foreground">{ALL_PROJECTS.length} projects on seven shelves, ready to copy.</span>
            <span className="shrink-0 pl-4 font-medium text-primary">Open the library</span>
          </p>
        </a>

        {/* GitHub */}
        <div data-swarm-block className="glass-strong flex flex-col rounded-3xl p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center gap-4">
            {gh?.avatar ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={`${gh.avatar}&s=112`}
                alt=""
                width={56}
                height={56}
                loading="lazy"
                className="size-14 rounded-2xl border border-white/10 object-cover"
              />
            ) : (
              <span className="grid size-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
                <GithubMark className="size-6" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-bold">{gh?.name ?? site.fullName}</p>
              <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                <GithubMark className="size-3.5" />@{site.links.githubUser}
              </p>
            </div>
          </div>
          {gh?.bio && <p className="mt-5 max-w-[48ch] text-sm leading-relaxed text-muted-foreground">{gh.bio}</p>}

          <div className="mt-6 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>repositories</span>
            <span className="tabular-nums">{gh ? `${gh.publicRepos} public` : 'on github.com'}</span>
          </div>
          <ul className="mt-1 divide-y divide-white/[0.06]">
            {repos.map((r) => (
              <RepoRow key={r.name} repo={r} />
            ))}
          </ul>

          {/* What the main repo holds, by shelf. */}
          <div className="mt-6">
            <p className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
              <span>inside {SKILLS_REPO.name}</span>
              <span className="tabular-nums">{FOLDERS} folders</span>
            </p>
            <div className="mt-3 flex h-2.5 gap-1 overflow-hidden rounded-full" aria-hidden="true">
              {REPO_SHELVES.map((shelf, i) => (
                <span
                  key={shelf.id}
                  className="h-full rounded-full bg-primary"
                  style={{ flexGrow: shelf.projects.length, opacity: 1 - i * 0.14 }}
                />
              ))}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              {REPO_SHELVES.map((shelf, i) => (
                <li key={shelf.id} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full bg-primary" style={{ opacity: 1 - i * 0.14 }} aria-hidden="true" />
                  <span className="truncate text-muted-foreground">{shelf.label}</span>
                  <span className="ml-auto font-mono text-[11px] tabular-nums text-foreground/80">{shelf.projects.length}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto pt-6">
            <CopyCommand command={`git clone ${main.url}.git`} />
            <a
              href={site.links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="group/all mt-3 flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm font-medium transition-[border-color,background-color] duration-300 hover:border-primary/40 hover:bg-primary/[0.06]"
            >
              <span className="flex items-center gap-2">
                <GithubMark className="size-4" />
                All repositories
              </span>
              <ArrowUpRight
                className="size-4 text-primary transition-transform duration-300 group-hover/all:-translate-y-0.5 group-hover/all:translate-x-0.5"
                aria-hidden="true"
              />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>

        {/* API directory */}
        <div data-swarm-block className="glass-strong grid gap-8 rounded-3xl p-6 sm:p-8 lg:col-span-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <Webhook className="size-3.5 text-primary" aria-hidden="true" />
              {site.handle.toLowerCase()} / apis
            </p>
            <h3 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
              Free APIs, <span className="text-muted-foreground">one search away.</span>
            </h3>
            <p className="mt-3 max-w-[46ch] text-muted-foreground">
              The repo&apos;s Public APIs list, {API_TOTAL.toLocaleString('en-US')} of them in {API_CATEGORIES} categories. Filter by
              auth, HTTPS and CORS and open the docs straight from here.
            </p>
            <Link
              href="/apis"
              className="group/api mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-[filter] duration-300 hover:brightness-110"
            >
              Browse the directory
              <ArrowRight className="size-4 transition-transform duration-300 group-hover/api:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-7" aria-label="Biggest API categories">
            {TOP_APIS.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/apis#${c.slug}`}
                  className="group/cat flex h-full flex-col justify-between gap-6 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 transition-[border-color,background-color] duration-300 hover:border-primary/40 hover:bg-white/[0.04]"
                >
                  <span className="text-[14px] font-medium leading-snug">{c.name}</span>
                  <span className="flex items-end justify-between">
                    <span className="font-display text-2xl font-bold tabular-nums">{c.count}</span>
                    <ArrowUpRight
                      className="size-4 text-muted-foreground transition-[color,transform] duration-300 group-hover/cat:-translate-y-0.5 group-hover/cat:translate-x-0.5 group-hover/cat:text-primary"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
