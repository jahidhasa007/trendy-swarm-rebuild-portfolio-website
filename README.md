# Trendy Swarm Rebuild Portfolio Website

A dark, animated portfolio for an independent builder, made with Next.js. On the first visit a small crew of AI-agent cursors builds the page in front of the visitor, then tours it and hands it over.

This repository is a **template**. All personal details are placeholders, so you can copy it and make it yours.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjahidhasa007%2Ftrendy-swarm-rebuild-portfolio-website&project-name=my-portfolio&repository-name=my-portfolio&env=ADMIN_PASSWORD&envDescription=A%20password%20for%20%2Fadmin%2C%20at%20least%208%20characters.%20Add%20GITHUB_TOKEN%20after%20the%20first%20deploy%3A%20see%20START-HERE.md.&envLink=https%3A%2F%2Fgithub.com%2Fjahidhasa007%2Ftrendy-swarm-rebuild-portfolio-website%2Fblob%2Fmain%2Fdocs%2FSTART-HERE.md)

**New here, or not a developer?** Follow the step-by-step guide: [docs/START-HERE.md](docs/START-HERE.md) (English) · [docs/START-HERE.bn.md](docs/START-HERE.bn.md) (বাংলা). It takes about 15 minutes and needs no code.

## What is inside

- **Swarm rebuild intro.** Agent cursors build the first screen, copy repeated parts instead of rebuilding them, and wait in a small ring between jobs. A short tour shows the rest of the page, and any scroll, touch or key press hands control back to the visitor. It plays once per tab session, and never with reduced motion.
- **Four colour themes** (lime, lavender, cherry, cyan) and a theme orb to switch between them.
- **Hero** with a glass portrait that shatters into a short "about" card.
- **Work** cards for three projects, a **Lab** section with a dot hologram, field notes and a command terminal, a playable **night-walk game**, **About**, **Services** with a 3D robot, **Open source**, an **AI news** strip and a **contact form**.
- Extra pages: `/skills` (an AI skills library), `/apis` (a free-APIs directory) and `/news` (an AI newsfeed). There is also an MCP endpoint at `/api/mcp`.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Motion, GSAP, three.js and Spline. Uses pnpm.

## Run it locally

You need Node.js 20 or newer and pnpm.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. To see the swarm intro again, open the site in a new tab.

## Make it yours

1. **`content/site.json`.** Almost everything personal lives here: your handle (the wordmark), name, intro, roles, location, time zone, links, stats, bio, the portrait card, services, projects, the lab and the game preview. You can edit it by hand, or in the browser with the [admin panel](#admin-panel-and-inbox).
2. **Images** go in `public/images`. Set their paths in `content/site.json`. A slot set to `null` shows a designed stand-in.
   - `portrait`: 4:5, about 1200 × 1500
   - project screenshots: 16:10
3. **Lab media.** Replace the placeholders, keeping the file names or updating the paths in the code:
   - `public/images/lab/*.webp`: field-notes plates
   - `public/videos/nevchun-clip.*`: lab clip
   - `public/videos/game-idea.*`: game preview
4. **Hologram.** The Lab bust is a 3D model (GLB) turned into about 66,000 dots in the browser. It loads from the external URL in `MODEL_URL` (`components/visuals/dot-agent/engine.ts`). That model is not part of this repository and is not covered by its license, so for your own site point `MODEL_URL` at a model you have the rights to. If the URL stops working, the stage shows "Could not load".
5. **Map routes and labels** in `components/news/latest-news.tsx`, if you want them to show your own city.
6. **The 3D robot** in Services loads a public Spline scene (`ROBOT_SCENE` in `components/portfolio/services.tsx`). You can swap in your own.

## Admin panel and inbox

`/admin` lets you change the site without touching code. It has three parts:
- **Editing:** text, projects, links, services and the lab, plus image uploads.
- **My APIs and My skills:** your own additions to the library.
  - APIs show first in their category on `/apis`.
  - Skills, agents and commands get a "Made by me" section on `/skills` and a Markdown file at `/skills/mine/<name>`.
  - Both show in the MCP server: `search_apis`, `search_skills` (project `mine`) and `get_skill`.
  - They are kept in `content/library.json`.
- **Inbox:** the messages people send through the contact form. Reply, mark done or move back.

Copy `.env.example` to `.env.local` and set:

```bash
ADMIN_PASSWORD=         # at least 8 characters; without it /admin is off
GITHUB_TOKEN=           # fine-grained, this repository only: Contents + Issues, Read and write
GITHUB_REPO=            # owner/name; on Vercel the linked repository is used
NEXT_PUBLIC_SITE_URL=   # optional: your own domain; on Vercel the project's domain is used
```

**In local development** you don't need the token:
- Saves write `content/site.json` and `content/library.json` directly.
- Messages go to `.data/inbox.json`, which git ignores.

**On Vercel** both go through GitHub:
- A save commits to your repository, and Vercel redeploys in a minute or two.
- Each message becomes an issue labelled `inbox`. **Keep the repository private.** On a public repository visitors' names and emails would be public, so the inbox stays off there and the form asks people to email you instead.

The contact form sends no email by default. To get an email as well, set these, using [Resend](https://resend.com):
- `CONTACT_EMAIL=on`
- `RESEND_API_KEY`
- `CONTACT_TO_EMAIL`
- `CONTACT_FROM_EMAIL` (optional)

Never commit `.env.local`.

## Deploy

The easiest host is [Vercel](https://vercel.com). Two ways:

- **One click:** the **Deploy with Vercel** button at the top copies this repository into a new repository of yours and deploys it. It asks only for `ADMIN_PASSWORD`.
- **By hand:** click **Use this template** on GitHub to make your own copy (choose **Private**), then import it in Vercel and add the environment variables above.

Either way, add `GITHUB_TOKEN` afterwards so the admin panel can save. [docs/START-HERE.md](docs/START-HERE.md) walks through it.

## Data that comes from elsewhere

- The `/skills` library, the `/apis` directory and the MCP endpoint read data collected in [claude-skills-universe](https://github.com/jahidhasa007/claude-skills-universe). Each listed project keeps its own license. The rebuild scripts are in `scripts/`.
- `/news` shows headlines from public RSS feeds and links back to the publishers.

## Credits

Some UI pieces are adapted from open component libraries, including [Aceternity UI](https://ui.aceternity.com), [SmoothUI](https://smoothui.dev) and [21st.dev](https://21st.dev). Comments in each file say where it came from.

## License

[MIT](LICENSE). You may copy, change and use this template, including for commercial work, as long as you keep the copyright notice.
