/*
 * Everything personal lives in this file: change it to make the site yours.
 *
 * Image slots: drop your files into /public/images and set the `src` paths below.
 * Any slot left as null shows a designed, animated stand-in visual instead.
 */

export type ImageRef = {
  src: string | null
  alt: string
  hint: string
  /** 'contain' keeps the whole image visible; pair it with `bg` matching the image edges. */
  fit?: 'cover' | 'contain'
  /** CSS object-position, e.g. '50% 20%'. */
  position?: string
  bg?: string
}

export const site = {
  handle: 'YOU',
  fullName: 'Your Name',
  alias: 'yourhandle',
  headline: ['Real products,', 'built with AI.'],
  intro:
    'Independent builder from Your City. Websites, online stores and AI agents, designed and shipped end to end.',
  roles: ['Independent AI builder', 'AI builder', 'Creative technologist'],
  email: 'hello@example.com',
  location: 'Your City',
  /** Used for the local time shown beside the contact form. */
  timeZone: 'UTC',
  /** Public profiles. The GitHub user is also used to list live repositories on the site. */
  links: {
    githubUser: 'your-github-username',
    github: 'https://github.com/your-github-username?tab=repositories',
    /** Where the footer credit ("Designed & built by ...") points. */
    credit: 'https://example.com',
    skills: 'https://jahidhasa007.github.io/claude-skills-universe/',
  },
  available: true,
  socials: [
    { label: 'Email', value: 'hello@example.com', href: 'mailto:hello@example.com' },
    { label: 'WhatsApp', value: '+880 1XXX-XXXXXX', href: 'https://wa.me/8801XXXXXXXXX' },
    { label: 'Facebook', value: 'facebook.com/yourprofile', href: 'https://facebook.com/yourprofile' },
  ],
  stats: [
    { value: 3, suffix: '', label: 'Products live' },
    { value: 2, suffix: '', label: 'Countries served' },
    { value: 6, suffix: '', label: 'Steps every build follows' },
  ],
  portrait: {
    src: null,
    position: '50% 30%',
    alt: 'Portrait of Your Name',
    hint: 'Your portrait, 4:5, 1200 x 1500',
  } as ImageRef,
  workspace: {
    src: null,
    alt: 'Your Name workspace',
    hint: 'Your desk or setup, 4:3, 1200 x 900',
  } as ImageRef,
  bio: [
    "I didn't come into technology through a classroom. I came in through curiosity: wanting to know how things work, then building them myself.",
    'Today I build complete digital products on my own. Aesthetic restaurant websites, premium online stores, and a point-of-sale system that real restaurants use every day.',
    'My background in marketing shapes how I build. I think about the customer first, what they see and feel, then use AI-assisted development to turn that into something that works.',
  ],
  philosophy: ['explore', 'experiment', 'build', 'evolve'],
  philosophyBody:
    'Everything I build has to work in the real world: at a busy restaurant counter, in a shopping cart, on a slow connection.',
  beyond:
    "When I'm not building, I'm exploring new websites, new apps and new ideas. I value independent thinking, quiet spaces and the freedom to learn at my own pace.",
  services: [
    {
      title: 'Web development',
      body: 'Fast, good-looking sites and web apps, like a restaurant menu with 3D dishes and online ordering.',
      icon: 'globe',
    },
    {
      title: 'E-commerce systems',
      body: 'Online stores and the tools behind them, selling in more than one market.',
      icon: 'bag',
    },
    {
      title: 'AI-assisted development',
      body: 'I build with AI agents in small steps. Every change is reviewed and tested before it ships.',
      icon: 'cpu',
    },
    {
      title: 'Autonomous agents',
      body: 'Agents that plan and act on their own, built and tested in the lab.',
      icon: 'bot',
    },
    {
      title: 'Creative experiments',
      body: 'Small prototypes and games for testing ideas, like the night-walk game below.',
      icon: 'flask',
    },
  ],
  tech: [
    { name: 'Next.js', icon: 'nextdotjs' },
    { name: 'React', icon: 'react' },
    { name: 'TypeScript', icon: 'typescript' },
    { name: 'JavaScript', icon: 'javascript' },
    { name: 'Tailwind CSS', icon: 'tailwindcss' },
    { name: 'Supabase', icon: 'supabase' },
    { name: 'Vercel', icon: 'vercel' },
    { name: 'Electron', icon: 'electron' },
    { name: 'SQLite', icon: 'sqlite' },
    { name: 'Claude Code', icon: 'anthropic' },
  ],
}

export type Project = {
  slug: string
  title: string
  kind: string
  description: string
  highlights: string[]
  tech: string[]
  link: string
  image: ImageRef
  callout: { label: string; value: string }
}

export const projects: Project[] = [
  {
    slug: 'restaurant',
    title: 'Sample Restaurant',
    kind: 'Restaurant website',
    description:
      "A website for a Thai and Japanese restaurant with an aesthetic visual direction, immersive 3D elements and online ordering. It brings the restaurant's atmosphere online and makes ordering effortless.",
    highlights: ['Immersive 3D elements', 'Online ordering', 'Aesthetic art direction'],
    tech: ['Next.js', 'React', 'Tailwind CSS'],
    link: 'https://example.com/',
    callout: { label: 'experience', value: '3D menu + online ordering' },
    image: { src: '/images/project-restaurant.webp', alt: 'Restaurant website screenshot', hint: 'Site screenshot, 16:10', position: '50% 40%' },
  },
  {
    slug: 'pos',
    title: 'Sample Smart POS',
    kind: 'Offline-first restaurant POS',
    description:
      'A point-of-sale system built for real restaurant counters and already running live. Billing, kitchen orders and reports keep working when the internet drops, then sync to the cloud.',
    highlights: ['Works offline, syncs online', 'Kitchen ticket printer routing', 'Tables and fast settlement', 'Cloud sales dashboard'],
    tech: ['Electron', 'React', 'SQLite', 'Supabase'],
    link: 'https://example.com/',
    callout: { label: 'status', value: 'Running live, offline-first' },
    image: { src: '/images/project-pos.webp', alt: 'POS app screenshot', hint: 'App screenshot' },
  },
  {
    slug: 'store',
    title: 'Sample Store',
    kind: 'Premium e-commerce',
    description:
      'A premium online store for one market, with a separate version adapted for a second. An elegant storefront, beautiful product presentation and a smooth journey tailored to each market.',
    highlights: ['Two market editions', 'Elegant product pages', 'Smooth checkout'],
    tech: ['Next.js', 'Supabase', 'Tailwind CSS'],
    link: 'https://example.com/',
    callout: { label: 'markets', value: 'Two markets' },
    image: { src: '/images/project-store.webp', alt: 'Store screenshot', hint: 'Store screenshot, 16:10' },
  },
]

export const lab = {
  title: 'AGENT-01',
  kind: 'Autonomous AI agent',
  status: 'Research and early development',
  description:
    'An ongoing exploration into an autonomous AI agent that goes beyond conversation to plan, decide and act on its own.',
  commands: {
    status: [
      'agent: AGENT-01',
      'phase: research + early development',
      'focus: planning, decision making, tool use',
    ],
    architecture: [
      'perceive  -> read goals, context and memory',
      'plan      -> break goals into steps',
      'act       -> call tools, write code, browse',
      'reflect   -> score results, update memory',
    ],
    roadmap: [
      '[x] agent loop prototype',
      '[x] tool calling layer',
      '[ ] long-term memory',
      '[ ] autonomous task runs',
    ],
    whoami: ['built by YOU (Your Name)', 'learning by building, one loop at a time'],
  } as Record<string, string[]>,
}

export const moreWork = [
  {
    slug: 'games',
    title: 'Get home',
    description:
      'A playable slice of a night-walk game: walk home through the lanes at night without getting your phone snatched. Lamps help you see, and help them see you.',
    image: { src: null, alt: 'Game screenshot', hint: 'Game screenshot, 4:3' } as ImageRef,
  },
]
