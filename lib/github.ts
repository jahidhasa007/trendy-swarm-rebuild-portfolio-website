export type Repo = {
  name: string
  description: string | null
  url: string
  homepage: string | null
  language: string | null
  stars: number
  forks: number
  topics: string[]
  pushedAt: string
}

export type GithubProfile = {
  login: string
  name: string | null
  bio: string | null
  avatar: string
  url: string
  publicRepos: number
  repos: Repo[]
}

const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'trendy-swarm-portfolio' }

/*
 * Public profile and repositories, read from the GitHub API on the server and cached for an hour
 * (the unauthenticated API allows 60 calls an hour). Returns null if GitHub cannot be reached, so
 * the page still renders with plain links.
 */
export async function getGithub(user: string): Promise<GithubProfile | null> {
  try {
    const opts = { headers: HEADERS, next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) }
    const [p, r] = await Promise.all([
      fetch(`https://api.github.com/users/${user}`, opts),
      fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=pushed`, opts),
    ])
    if (!p.ok || !r.ok) return null
    const profile = await p.json()
    const list: Array<Record<string, unknown>> = await r.json()
    const repos = list
      .filter((x) => !x.fork && !x.archived)
      .map(
        (x): Repo => ({
          name: String(x.name),
          description: (x.description as string) ?? null,
          url: String(x.html_url),
          homepage: (x.homepage as string) || null,
          language: (x.language as string) ?? null,
          stars: Number(x.stargazers_count) || 0,
          forks: Number(x.forks_count) || 0,
          topics: Array.isArray(x.topics) ? (x.topics as string[]) : [],
          pushedAt: String(x.pushed_at),
        }),
      )
      .sort((a, b) => b.stars - a.stars || +new Date(b.pushedAt) - +new Date(a.pushedAt))
    return {
      login: profile.login,
      name: profile.name ?? null,
      bio: profile.bio ?? null,
      avatar: profile.avatar_url,
      url: profile.html_url,
      publicRepos: Number(profile.public_repos) || repos.length,
      repos,
    }
  } catch {
    return null
  }
}
