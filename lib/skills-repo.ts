import apiData from '@/lib/public-apis-meta.json'

/** Size of the Public APIs list, counted from the data (the repo README rounds it to 1,400+). */
export const API_TOTAL: number = apiData.total
export const API_CATEGORIES: number = apiData.categories.length
const apisRounded = `${(Math.floor(API_TOTAL / 100) * 100).toLocaleString('en-US')}+`

/*
 * The Claude Skills Universe library (github.com/jahidhasa007/claude-skills-universe), written up
 * from its README and its showcase site so the whole library can be read here. Kept in code rather
 * than fetched so it reads well even when GitHub is slow or rate-limited. Update it when a project
 * is added to the repo.
 */

export type RepoProject = {
  /** Display name, as the library writes it. */
  name: string
  /** Folder inside the repo. Missing for projects installed from npm. */
  path?: string
  /** The npm package, for the 3D projects that come from npm instead of a folder. */
  npm?: string
  /** The original project on GitHub (owner/name), or the repo folder for in-house skills. */
  src: string
  /** The original's home page, when it is not a GitHub repository. */
  home?: string
  /** One line next to the folder in the tree. */
  note: string
  /** What it is, in a sentence or two. */
  blurb: string
  /** Short facts shown as badges. */
  stats: string[]
  files?: number
  /** Named agents that ship with the project. */
  agents?: string[]
  /** A page on this site that opens the project up (the API directory). */
  page?: { href: string; label: string }
}

export type RepoShelf = {
  id: 'agents' | 'design' | 'dev' | 'business' | 'media' | 'visual' | 'apis'
  label: string
  /** One line about the shelf, as on the library. */
  summary: string
  projects: RepoProject[]
}

export const SKILLS_REPO = {
  owner: 'jahidhasa007',
  name: 'claude-skills-universe',
  url: 'https://github.com/jahidhasa007/claude-skills-universe',
  tagline: 'An open-source arsenal for building with AI.',
  /** Filled in below the shelves, with the project count taken from them. */
  summary: '',
  license: 'MIT',
  language: 'TypeScript',
  glance: [
    { value: '400+', label: 'skills' },
    { value: '85+', label: 'agents' },
    { value: '99', label: 'commands' },
    { value: '', label: 'projects' },
    { value: apisRounded, label: 'APIs' },
    { value: '50+', label: 'themes' },
  ],
}

const ECC_AGENTS = [
  'a11y-architect',
  'agent-evaluator',
  'architect',
  'bengali-reviewer',
  'build-error-resolver',
  'chief-of-staff',
  'code-architect',
  'code-explorer',
  'code-reviewer',
  'code-simplifier',
  'comment-analyzer',
  'commit-reviewer',
  'conversation-analyzer',
  'cpp-build-resolver',
  'cpp-reviewer',
  'csharp-reviewer',
  'dart-build-resolver',
  'database-reviewer',
  'django-build-resolver',
  'django-reviewer',
  'doc-updater',
  'docs-lookup',
  'e2e-runner',
  'fastapi-reviewer',
  'flutter-reviewer',
  'fsharp-reviewer',
  'gan-evaluator',
  'gan-generator',
  'gan-planner',
  'gdscript-reviewer',
  'go-build-resolver',
  'go-reviewer',
  'harmonyos-app-resolver',
  'harness-optimizer',
  'healthcare-reviewer',
  'homelab-architect',
  'java-build-resolver',
  'java-reviewer',
  'kotlin-build-resolver',
  'kotlin-reviewer',
  'loop-operator',
  'marketing-agent',
  'mle-reviewer',
  'network-architect',
  'network-config-reviewer',
  'network-troubleshooter',
  'opensource-forker',
  'opensource-packager',
  'opensource-sanitizer',
  'performance-optimizer',
  'php-reviewer',
  'planner',
  'pr-test-analyzer',
  'python-reviewer',
  'pytorch-build-resolver',
  'rag-pipeline-reviewer',
  'react-build-resolver',
  'react-reviewer',
  'refactor-cleaner',
  'ruby-reviewer',
  'rust-build-resolver',
  'rust-reviewer',
  'security-reviewer',
  'seo-specialist',
  'silent-failure-hunter',
  'spec-miner',
  'swift-build-resolver',
  'swift-reviewer',
  'tdd-guide',
  'type-design-analyzer',
  'typescript-reviewer',
  'vue-reviewer',
]

export const REPO_SHELVES: RepoShelf[] = [
  {
    id: 'agents',
    label: 'AI agents & skills',
    summary: '4 projects, 77+ agents',
    projects: [
      {
        name: 'ECC',
        path: 'ecc',
        src: 'affaan-m/ecc',
        note: '328 skills, 72 agents',
        blurb:
          'The operating system for AI agent harnesses: skills, instincts, memory, security scanning and research-first development. Runs across Claude Code, Codex, Cursor, OpenCode, Gemini, Zed and Copilot.',
        stats: ['328 skills', '72 agents', '99 commands'],
        files: 4951,
        agents: ECC_AGENTS,
      },
      {
        name: 'Sellbird',
        path: 'sellbird',
        src: 'ethanplusai/sellbird',
        note: 'sales automation, MCP',
        blurb: 'AI sales automation with five specialised agents for prospecting, outreach and closing, plus a full MCP server for Claude Code.',
        stats: ['17 skills', '5 agents', 'MCP server'],
        files: 325,
        agents: ['analyst', 'scout', 'writer', 'sender', 'handler'],
      },
      {
        name: 'Paperclip',
        path: 'paperclip',
        src: 'paperclipai/paperclip',
        note: 'AI dev platform',
        blurb: 'A full-stack platform for managing AI agents, with codemod runners and automated code-transformation workflows.',
        stats: ['2 agents'],
        files: 17300,
        agents: ['codemod-runner', 'token-auditor'],
      },
      {
        name: 'Open Generative AI',
        path: 'open-generative-ai',
        src: 'anil-matcha/open-generative-ai',
        note: 'video generation',
        blurb: 'An open-source alternative to AI video platforms: generative video, image and content creation, powered by MuAPI.',
        stats: ['AI video', 'AI image'],
        files: 262,
      },
    ],
  },
  {
    id: 'design',
    label: 'Design & UI systems',
    summary: '5 projects, 5 agents, 50+ themes',
    projects: [
      {
        name: 'Hallmark',
        path: 'hallmark',
        src: 'nutlope/hallmark',
        note: '50+ themes, linting',
        blurb: 'A design skill that refuses to look AI-generated: 50+ hand-made themes, a token system and linting that catches generic patterns.',
        stats: ['50+ themes', 'design linting'],
        files: 860,
      },
      {
        name: 'Impeccable',
        path: 'impeccable',
        src: 'pbakaus/impeccable',
        note: 'critique & audit',
        blurb: 'A pixel-level quality bar for AI agents: automated critique, audit, asset production and design documentation.',
        stats: ['5 agents', 'critique & audit'],
        files: 5257,
        agents: [
          'impeccable-asset-producer',
          'impeccable-documenter',
          'impeccable-finish-reviewer',
          'impeccable-manual-edit-applier',
          'impeccable-motion-reviewer',
        ],
      },
      {
        name: 'Anatomy',
        path: 'anatomy',
        src: 'wheresryan22/anatomy',
        note: 'SVG, WebGL, 3D figures',
        blurb: 'Explains ideas by building them as working objects: interactive isometric figures with many small, precise parts, in SVG, WebGL and 3D.',
        stats: ['SVG', 'WebGL', '3D'],
        files: 173,
      },
      {
        name: 'Unslop',
        path: 'skills/unslop',
        src: 'skills/unslop',
        home: 'https://heydamir.design/unslop',
        note: 'anti-generic design',
        blurb: 'An anti-generic design skill for real, polished interfaces: design craft, reference material and scripts against the AI look.',
        stats: ['anti-generic', 'agents', 'references'],
      },
      {
        name: 'Ponytail',
        path: 'ponytail',
        src: 'dietrichgebert/ponytail',
        note: 'creative workflows',
        blurb: 'The lazy senior dev: design tools and creative workflows built on most quality for least effort.',
        stats: ['workflows'],
        files: 225,
      },
    ],
  },
  {
    id: 'dev',
    label: 'Developer skills & tools',
    summary: '2 projects',
    projects: [
      {
        name: 'Security Audit Skill',
        path: 'security-audit-skill',
        src: 'cloudflare/security-audit-skill',
        note: '6-phase audit',
        blurb:
          "Cloudflare's six-phase security workflow with isolated agents: sandbox reproduction, severity classification and fix verification. It seeded Cloudflare's internal vulnerability discovery harness.",
        stats: ['6-phase workflow', 'isolated agents', 'by Cloudflare'],
        files: 615,
      },
      {
        name: 'Matt Pocock Skills',
        path: 'mattpocock-skills',
        src: 'mattpocock/skills',
        note: 'TypeScript mastery',
        blurb: 'TypeScript mastery from one of the best-known TS teachers: engineering, productivity and workflow skills in five categories.',
        stats: ['5 categories', 'TypeScript'],
        files: 227,
      },
    ],
  },
  {
    id: 'business',
    label: 'Productivity & business',
    summary: '7 projects, 67,000+ files',
    projects: [
      {
        name: 'AppFlowy',
        path: 'appflowy',
        src: 'appflowy-io/appflowy',
        note: 'Notion alternative',
        blurb: 'An open-source Notion alternative: notes, tasks, databases and kanban boards, built with Flutter and Rust.',
        stats: ['Notion alt', 'Flutter + Rust'],
        files: 4597,
      },
      {
        name: 'OpenProject',
        path: 'openproject',
        src: 'opf/openproject',
        note: 'project management',
        blurb: 'Enterprise project management: Gantt charts, agile boards, time tracking and cost reports for teams of any size.',
        stats: ['enterprise PM'],
        files: 27658,
      },
      {
        name: 'Cal.diy',
        path: 'cal.diy',
        src: 'calcom/cal.diy',
        note: 'scheduling',
        blurb: 'Open-source scheduling infrastructure by Cal.com: a self-hosted calendar for appointments and bookings.',
        stats: ['by Cal.com'],
        files: 7712,
      },
      {
        name: 'Chatwoot',
        path: 'chatwoot',
        src: 'chatwoot/chatwoot',
        note: 'customer engagement',
        blurb: 'A customer engagement suite: live chat, email, social support and CRM in one platform.',
        stats: ['live chat', 'CRM'],
        files: 10324,
      },
      {
        name: 'Cap',
        path: 'cap',
        src: 'capsoftware/cap',
        note: 'screen recording',
        blurb: 'Shareable screen recordings: open source, fast, and built for teams that want to own their data.',
        stats: ['screen capture', '1 agent'],
        files: 6344,
        agents: ['coderabbit-pr-reviewer'],
      },
      {
        name: 'OpenWhispr',
        path: 'openwhispr',
        src: 'OpenWhispr/openwhispr',
        note: 'private messaging',
        blurb: 'Private, encrypted messaging for macOS, Windows and Linux.',
        stats: ['encrypted', 'cross-platform'],
        files: 4835,
      },
      {
        name: 'Open SEO',
        path: 'open-seo',
        src: 'every-app/open-seo',
        note: 'Semrush alternative',
        blurb: 'An open-source Semrush and Ahrefs alternative: a pay-as-you-go SEO toolkit you control, with built-in agent skills.',
        stats: ['keyword research', 'site audit', 'AI skills'],
        files: 2728,
      },
    ],
  },
  {
    id: 'media',
    label: 'Audio & media',
    summary: '3 projects, 922 sounds',
    projects: [
      {
        name: 'Claude Eyes',
        path: 'claude-eyes',
        src: 'moritzkremb/claude-eyes',
        note: 'video perception',
        blurb: 'Gives a coding agent eyes for video, bridging text and image AI with real video understanding.',
        stats: ['video perception'],
        files: 33,
      },
      {
        name: 'VoiceStudio',
        path: 'voicestudio',
        src: 'debpalash/voicestudio',
        note: 'voice synthesis',
        blurb: 'A voice synthesis and audio studio: build, tune and generate voice content with AI.',
        stats: ['1 agent', 'voice synth'],
        files: 5158,
        agents: ['owner-judge'],
      },
      {
        name: 'Earshot',
        path: 'earshot',
        src: 'Leonxlnx/earshot',
        note: '922 sound designs',
        blurb: 'Sound effects for AI agents: 922 sound designs, recorded sounds rebuilt in code. Ask in words, get a rendered match.',
        stats: ['922 sounds'],
        files: 1485,
      },
    ],
  },
  {
    id: 'visual',
    label: '3D & visual effects',
    summary: '4 npm packages',
    projects: [
      {
        name: 'React Three Fiber',
        npm: '@react-three/fiber',
        src: 'pmndrs/react-three-fiber',
        note: 'React renderer for Three.js',
        blurb: 'A React renderer for Three.js: build 3D scenes declaratively with JSX. The most popular React 3D library.',
        stats: ['3D rendering', 'React + Three.js'],
      },
      {
        name: 'Liquid Glass JS',
        npm: 'liquid-glass-js',
        src: 'dashersw/liquid-glass-js',
        note: 'glass effects',
        blurb: 'Realistic liquid-glass effects with real-time rendering for web interfaces.',
        stats: ['glass effects'],
      },
      {
        name: 'ShaderGradient',
        npm: 'shadergradient',
        src: 'ruucm/shadergradient',
        note: 'shader gradients',
        blurb: 'Animated shader gradients for backgrounds, hero sections and visual effects.',
        stats: ['shaders'],
      },
      {
        name: 'Liquid Logo',
        npm: 'liquid-logo',
        src: 'paper-design/liquid-logo',
        note: 'fluid logo effects',
        blurb: 'Fluid, animated logo effects with adjustable physics for web projects.',
        stats: ['fluid animation'],
      },
    ],
  },
  {
    id: 'apis',
    label: 'API directory',
    summary: `${API_TOTAL.toLocaleString('en-US')} free APIs in ${API_CATEGORIES} topics`,
    projects: [
      {
        name: 'Public APIs',
        path: 'public-apis',
        src: 'public-apis/public-apis',
        note: `${apisRounded} free APIs`,
        blurb: `A community list of free APIs for development, sorted into ${API_CATEGORIES} topics: animals, finance, weather, games, music, government, geocoding and more. The go-to place to find a free API.`,
        stats: [`${API_TOTAL.toLocaleString('en-US')} APIs`, `${API_CATEGORIES} topics`, 'free'],
        page: { href: '/apis', label: 'Browse all APIs' },
      },
    ],
  },
]

/** Anchor id for a project on the /skills page. */
export const projectId = (p: { name: string }) =>
  p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const ALL_PROJECTS = REPO_SHELVES.flatMap((shelf) => shelf.projects.map((p) => ({ ...p, shelf: shelf.id })))

// The project count comes from the shelves, so the summary can't drift from the list.
SKILLS_REPO.summary = `${ALL_PROJECTS.length} open-source projects, 400+ AI skills, 85+ agents and ${apisRounded} free APIs, collected for developers building with Claude, Codex, Cursor and beyond.`
SKILLS_REPO.glance.find((g) => g.label === 'projects')!.value = String(ALL_PROJECTS.length)

/** Where a project lives: its folder in the repo, or its own repo for npm packages. */
export const projectUrl = (p: RepoProject) =>
  p.path ? `${SKILLS_REPO.url}/tree/HEAD/${p.path}` : `https://github.com/${p.src}`

/** The command that gets it: the folder after cloning, or the npm install. */
/** Where the original lives: its own page, its GitHub repository, or its folder in the collection. */
export const sourceUrl = (p: RepoProject) => p.home ?? (p.src === p.path ? projectUrl(p) : `https://github.com/${p.src}`)

export const projectCommand = (p: RepoProject) => (p.npm ? `npm i ${p.npm}` : `cd ${SKILLS_REPO.name}/${p.path}`)
