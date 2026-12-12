import { createMcpHandler } from 'mcp-handler'
import { z } from 'zod'
import {
  API_CATEGORIES,
  COLLECTION,
  INDEX_INFO,
  ITEMS,
  apiCategory,
  apiLine,
  MINE,
  MY_COUNTS,
  fetchRepoFile,
  fileUrl,
  findItems,
  itemAt,
  itemLine,
  projectBlock,
  projectOf,
  readItem,
  searchApis,
  searchItems,
} from '@/lib/mcp/catalog'
import { ALL_PROJECTS, REPO_SHELVES, sourceUrl } from '@/lib/skills-repo'

/*
 * The site's MCP server: the whole Claude Skills Universe (skills, agents, commands, projects) and the
 * Public APIs directory, for any MCP client. Stateless Streamable HTTP, read-only, no sign-in.
 * Connect a client to <site>/api/mcp.
 */

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] })
const fail = (t: string) => ({ content: [{ type: 'text' as const, text: t }], isError: true })
const READ = { readOnlyHint: true, openWorldHint: false } as const
const kindSchema = z.enum(['skill', 'agent', 'command']).optional().describe('Only this kind. Leave out for all three.')

const counts = {
  skill: ITEMS.filter((i) => i.kind === 'skill').length,
  agent: ITEMS.filter((i) => i.kind === 'agent').length,
  command: ITEMS.filter((i) => i.kind === 'command').length,
}
const apiTotal = API_CATEGORIES.reduce((n, c) => n + c.count, 0)

const offsetSchema = z.number().int().min(0).default(0).describe('Skip this many results, to see the next page.')

/** "<count>, showing a–b" plus the offset for the next page, when there is one. */
function page<T>(all: T[], offset: number, limit: number, count: string, line: (x: T) => string) {
  const shown = all.slice(offset, offset + limit)
  const head = `${count}${all.length > shown.length ? `, showing ${offset + 1}–${offset + shown.length}` : ''}`
  const next = offset + shown.length < all.length ? `\n\nMore: call again with offset ${offset + shown.length}.` : ''
  return `${head}:\n\n${shown.map(line).join('\n')}${next}`
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      'overview',
      {
        title: 'Overview of the collection',
        description:
          'What this server holds: the Claude Skills Universe collection (projects by shelf, with skill, agent and command counts) and the Public APIs directory. Call this first if you do not know what is here.',
        inputSchema: z.object({}),
        annotations: READ,
      },
      async () =>
        text(
          [
            `# ${COLLECTION.name}`,
            COLLECTION.summary,
            `Repository: ${COLLECTION.url} (index built ${INDEX_INFO.built} at ${INDEX_INFO.commit.slice(0, 7)})`,
            `Indexed: ${ALL_PROJECTS.length} projects, ${counts.skill} skills, ${counts.agent} agents, ${counts.command} commands, ${apiTotal.toLocaleString('en-US')} public APIs in ${API_CATEGORIES.length} categories.`,
            ...(MY_COUNTS.skills || MY_COUNTS.apis
              ? [
                  `Also ${MY_COUNTS.label} additions: ${MY_COUNTS.skills} skill${MY_COUNTS.skills === 1 ? '' : 's'}, agent${MY_COUNTS.skills === 1 ? '' : 's'} or command${MY_COUNTS.skills === 1 ? '' : 's'} (search_skills with project "${MINE}") and ${MY_COUNTS.apis} API${MY_COUNTS.apis === 1 ? '' : 's'}, listed first.`,
                ]
              : []),
            '',
            ...REPO_SHELVES.map(
              (s) =>
                // Every shelf line starts with its project count, so the shelves add up to the total.
                `## ${s.label} (${/^\d+ projects?\b/.test(s.summary) ? s.summary : `${s.projects.length} project${s.projects.length === 1 ? '' : 's'}, ${s.summary}`})\n${s.projects.map((p) => `- ${p.name}: ${p.note}`).join('\n')}`,
            ),
            '',
            'Tools: search_skills, get_skill, list_projects, get_project, search_apis, list_api_categories.',
          ].join('\n'),
        ),
    )

    server.registerTool(
      'search_skills',
      {
        title: 'Search skills, agents and commands',
        description:
          'Search every skill (SKILL.md), agent and slash command in the collection by words in the name, project or description, e.g. "react review", "security audit", "seo". Returns names, projects and paths; use get_skill for the full instructions.',
        inputSchema: z.object({
          query: z.string().describe('Words to look for. Every word must match.'),
          kind: kindSchema,
          project: z.string().optional().describe('Only this project, e.g. "ecc", "impeccable", "Matt Pocock Skills".'),
          limit: z.number().int().min(1).max(50).default(15),
          offset: offsetSchema,
        }),
        annotations: READ,
      },
      async ({ query, kind, project, limit, offset }) => {
        const hits = searchItems(query, { kind, project })
        if (!hits.length) return text(`Nothing matches "${query}". Try fewer or broader words, or call overview to see what is here.`)
        if (offset >= hits.length) return text(`${hits.length} results for "${query}"; offset ${offset} is past the end.`)
        return text(page(hits, offset, limit, `${hits.length} match${hits.length === 1 ? '' : 'es'} for "${query}"`, itemLine))
      },
    )

    server.registerTool(
      'get_skill',
      {
        title: 'Get a skill, agent or command',
        description:
          'The full file of one skill, agent or command (its SKILL.md or agent/command markdown), fetched from the repository. Follow its instructions to use it. Pass the name from search_skills, or the exact path it showed.',
        inputSchema: z.object({
          name: z.string().optional().describe('The name, e.g. "rust-reviewer", "tdd", "impeccable".'),
          kind: kindSchema,
          project: z.string().optional().describe('The project, when the same name exists in more than one.'),
          path: z.string().optional().describe('The exact file path search_skills showed, e.g. "security-audit-skill/skills/security-audit/SKILL.md". Picks that one file.'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ name, kind, project, path }) => {
        let item
        if (path) {
          item = itemAt(path)
          if (!item) return fail(`No indexed file at "${path}". Use the path exactly as search_skills shows it.`)
        } else {
          if (!name) return fail('Pass a name (or the path search_skills showed).')
          const found = findItems(name, { kind, project })
          if (!found.length) return fail(`No skill, agent or command is called "${name}". Use search_skills to find the right name.`)
          const exact = found.filter((f) => f.n.toLowerCase() === name.toLowerCase())
          if (found.length > 1 && exact.length !== 1) {
            return text(`"${name}" matches more than one. Call again with the path of the one you want:\n\n${found.slice(0, 10).map(itemLine).join('\n')}`)
          }
          item = exact.length === 1 ? exact[0] : found[0]
        }
        try {
          const body = await readItem(item)
          const p = projectOf(item.p)
          const from = item.p === MINE ? MY_COUNTS.label : `${p?.name ?? item.p} (${p ? sourceUrl(p) : COLLECTION.url})`
          return text(
            `<!-- ${item.kind} "${item.n}" from ${from}; file: ${fileUrl(item.f)}.${item.p === MINE ? '' : " It keeps its project's license."} -->\n\n${body}`,
          )
        } catch (e) {
          return fail(`Could not fetch ${item.f}: ${(e as Error).message}. The file is at ${fileUrl(item.f)}.`)
        }
      },
    )

    server.registerTool(
      'list_projects',
      {
        title: 'List the projects',
        description: 'Every project in the collection with its shelf, facts, source repo and the command to get it. Optionally one shelf.',
        inputSchema: z.object({
          shelf: z.enum(REPO_SHELVES.map((s) => s.id) as [string, ...string[]]).optional().describe(REPO_SHELVES.map((s) => `${s.id} = ${s.label}`).join('; ')),
        }),
        annotations: READ,
      },
      async ({ shelf }) => text(ALL_PROJECTS.filter((p) => !shelf || p.shelf === shelf).map(projectBlock).join('\n\n')),
    )

    server.registerTool(
      'get_project',
      {
        title: 'Get a project',
        description: "One project's facts plus its README from the repository, and the skills, agents and commands indexed from it.",
        inputSchema: z.object({ name: z.string().describe('Project name or folder, e.g. "ECC", "hallmark", "Public APIs".') }),
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ name }) => {
        const n = name.toLowerCase()
        const p =
          ALL_PROJECTS.find((x) => x.name.toLowerCase() === n || x.path?.toLowerCase() === n || x.npm?.toLowerCase() === n) ??
          ALL_PROJECTS.find((x) => x.name.toLowerCase().includes(n) || x.path?.toLowerCase().includes(n))
        if (!p) return fail(`No project called "${name}". Projects: ${ALL_PROJECTS.map((x) => x.name).join(', ')}.`)
        const items = ITEMS.filter((i) => projectOf(i.p)?.name === p.name)
        const list = (['skill', 'agent', 'command'] as const)
          .map((k) => {
            const names = items.filter((i) => i.kind === k).map((i) => i.n)
            return names.length ? `${k}s (${names.length}): ${names.join(', ')}` : ''
          })
          .filter(Boolean)
          .join('\n')
        let readme = ''
        if (p.path) {
          try {
            readme = `\n\n---\nREADME (${p.path}/README.md):\n\n${await fetchRepoFile(`${p.path}/README.md`, 20_000)}`
          } catch {}
        }
        return text(`${projectBlock(p)}${list ? `\n\n${list}` : ''}${readme}`)
      },
    )

    server.registerTool(
      'search_apis',
      {
        title: 'Search public APIs',
        description: `Search ${apiTotal.toLocaleString('en-US')} free public APIs (the public-apis list) by words, category, auth, HTTPS and CORS, e.g. query "weather", auth "none". Returns name, link, description and access details.`,
        inputSchema: z.object({
          query: z.string().optional().describe('Words in the name or description.'),
          category: z.string().optional().describe('A category name or slug from list_api_categories, e.g. "finance", "machine-learning".'),
          auth: z.enum(['any', 'none', 'apiKey', 'OAuth']).default('any').describe('"none" = no key needed.'),
          https_only: z.boolean().default(false),
          cors_only: z.boolean().default(false).describe('Only APIs that allow browser (CORS) requests.'),
          limit: z.number().int().min(1).max(50).default(15),
          offset: offsetSchema,
        }),
        annotations: READ,
      },
      async ({ query, category, auth, https_only, cors_only, limit, offset }) => {
        if (category && !apiCategory(category)) {
          return fail(`Unknown category "${category}". Categories: ${API_CATEGORIES.map((c) => c.slug).join(', ')}.`)
        }
        const hits = searchApis({ query, category, auth, httpsOnly: https_only, corsOnly: cors_only })
        if (!hits.length) return text('No API matches all of that. Try fewer filters or another word.')
        if (offset >= hits.length) return text(`${hits.length} APIs match; offset ${offset} is past the end.`)
        return text(page(hits, offset, limit, `${hits.length} API${hits.length === 1 ? '' : 's'}`, apiLine))
      },
    )

    server.registerTool(
      'list_api_categories',
      {
        title: 'List API categories',
        description: 'The categories of the Public APIs directory with how many APIs each has.',
        inputSchema: z.object({}),
        annotations: READ,
      },
      async () => text(API_CATEGORIES.map((c) => `- ${c.name} (\`${c.slug}\`): ${c.count}`).join('\n')),
    )
  },
  {
    serverInfo: { name: 'skills-universe', version: '1.0.0' },
    instructions:
      'Read-only access to the Claude Skills Universe collection and a directory of free public APIs. Use search_skills then get_skill to load a skill and follow it; search_apis to find an API for a task. Each project keeps its own license.',
  },
)

export { handler as GET, handler as POST, handler as DELETE }
