/*
 * The AI newsfeed: headlines read on the server from each publisher's own RSS or Atom feed,
 * cached for 30 minutes. Only the title, a short summary, the date and a thumbnail are kept, and
 * every story links to the original. A feed that is down is skipped, not fatal.
 */

export type SourceKind = 'lab' | 'press'

export type NewsSource = {
  id: string
  name: string
  /** Two or three letters for the source badge. */
  short: string
  kind: SourceKind
  feed: string
  home: string
}

export type NewsItem = {
  id: string
  title: string
  link: string
  /** ISO date. */
  date: string
  summary: string
  image: string | null
  author: string | null
  source: string
}

export type SourceStatus = NewsSource & { ok: boolean; count: number }

export type NewsFeed = { items: NewsItem[]; sources: SourceStatus[]; fetchedAt: string }

export const SOURCES: NewsSource[] = [
  { id: 'openai', name: 'OpenAI', short: 'OA', kind: 'lab', feed: 'https://openai.com/news/rss.xml', home: 'https://openai.com/news/' },
  {
    id: 'deepmind',
    name: 'Google DeepMind',
    short: 'GDM',
    kind: 'lab',
    feed: 'https://deepmind.google/blog/rss.xml',
    home: 'https://deepmind.google/discover/blog/',
  },
  { id: 'google', name: 'Google AI', short: 'G', kind: 'lab', feed: 'https://blog.google/technology/ai/rss/', home: 'https://blog.google/technology/ai/' },
  { id: 'huggingface', name: 'Hugging Face', short: 'HF', kind: 'lab', feed: 'https://huggingface.co/blog/feed.xml', home: 'https://huggingface.co/blog' },
  {
    id: 'verge',
    name: 'The Verge',
    short: 'V',
    kind: 'press',
    feed: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    home: 'https://www.theverge.com/ai-artificial-intelligence',
  },
  {
    id: 'mittr',
    name: 'MIT Technology Review',
    short: 'TR',
    kind: 'press',
    feed: 'https://www.technologyreview.com/topic/artificial-intelligence/feed',
    home: 'https://www.technologyreview.com/topic/artificial-intelligence/',
  },
  { id: 'ars', name: 'Ars Technica', short: 'ARS', kind: 'press', feed: 'https://arstechnica.com/ai/feed/', home: 'https://arstechnica.com/ai/' },
  { id: 'wired', name: 'Wired', short: 'W', kind: 'press', feed: 'https://www.wired.com/feed/tag/ai/latest/rss', home: 'https://www.wired.com/tag/artificial-intelligence/' },
  {
    id: 'techcrunch',
    name: 'TechCrunch',
    short: 'TC',
    kind: 'press',
    feed: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    home: 'https://techcrunch.com/category/artificial-intelligence/',
  },
]

const UA = 'Mozilla/5.0 (compatible; xay-portfolio-news/1.0)'
const PER_SOURCE = 7
const MAX_AGE_DAYS = 30

/* ---------- A small, forgiving RSS/Atom reader ---------- */

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  hellip: '…',
}

function decode(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return NAMED[e.toLowerCase()] ?? m
  })
}

const unwrap = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')

/* Markup as it appears in the feed (often entity-encoded HTML), returned as HTML. */
const asHtml = (raw: string) => {
  const u = unwrap(raw)
  return /<[a-z]/i.test(u) ? u : decode(u)
}

function plain(raw: string) {
  return decode(
    asHtml(raw)
      .replace(/<(script|style|figure|figcaption)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()
}

function tag(block: string, name: string) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m ? m[1] : ''
}

function attr(block: string, name: string, key: string, where?: RegExp) {
  const re = new RegExp(`<${name}\\b([^>]*)/?>`, 'gi')
  for (const m of block.matchAll(re)) {
    if (where && !where.test(m[1])) continue
    const v = m[1].match(new RegExp(`\\b${key}\\s*=\\s*["']([^"']+)["']`, 'i'))
    if (v) return decode(v[1])
  }
  return ''
}

function clip(text: string, max = 220) {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,.;:–—-]+$/, '') + '…'
}

const isHttp = (u: string) => /^https?:\/\//i.test(u)

function parse(xml: string, source: NewsSource): NewsItem[] {
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? []
  const out: NewsItem[] = []
  for (const b of blocks) {
    const title = plain(tag(b, 'title'))
    let link = plain(tag(b, 'link'))
    if (!isHttp(link)) link = attr(b, 'link', 'href', /rel\s*=\s*["']alternate["']/i) || attr(b, 'link', 'href')
    if (!isHttp(link)) {
      const guid = plain(tag(b, 'guid'))
      if (isHttp(guid)) link = guid
    }
    const when = plain(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'))
    const date = new Date(when)
    if (!title || !isHttp(link) || Number.isNaN(+date)) continue

    const body = tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content')
    const rich = tag(b, 'content:encoded') || tag(b, 'content') || body
    let image =
      attr(b, 'media:thumbnail', 'url') ||
      attr(b, 'media:content', 'url', /medium\s*=\s*["']image["']|type\s*=\s*["']image/i) ||
      attr(b, 'media:content', 'url') ||
      attr(b, 'enclosure', 'url', /type\s*=\s*["']image/i)
    if (!image) {
      const img = asHtml(rich).match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)
      if (img) image = decode(img[1])
    }
    const author = plain(tag(b, 'dc:creator') || tag(tag(b, 'author'), 'name') || '') || null
    // Newsroom AI feeds also carry gadget and policy stories; keep only the ones about AI.
    if (source.kind === 'press' && !isAboutAi(`${title} ${plain(body)}`)) continue

    out.push({
      id: `${source.id}:${link}`,
      title,
      link,
      date: date.toISOString(),
      summary: clip(plain(body)),
      image: image && isHttp(image) ? image : null,
      author,
      source: source.id,
    })
  }
  return out
}

const AI_WORDS =
  /\b(artificial intelligence|machine learning|deep learning|LLMs?|large language models?|GPT[-\w.]*|ChatGPT|OpenAI|Anthropic|Claude|Gemini|DeepMind|Copilot|chatbots?|neural|agents?|agentic|generative|deepfakes?|Llama|Mistral|Grok|xAI|Perplexity|Nvidia|GPUs?|data cent(er|re)s?|robots?|robotics|humanoids?|superintelligence|AGI)\b/i

/** True when a headline and its summary are about AI ("AI" itself matched in capitals only). */
function isAboutAi(text: string) {
  return /\bA\.?I\b/.test(text) || AI_WORDS.test(text)
}

async function readSource(source: NewsSource): Promise<NewsItem[] | null> {
  try {
    const res = await fetch(source.feed, {
      headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8' },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(9000),
    })
    if (!res.ok) return null
    const xml = await res.text()
    if (!/<(rss|feed|rdf:RDF)\b/i.test(xml)) return null
    const cutoff = Date.now() - MAX_AGE_DAYS * 864e5
    const items = parse(xml, source).sort((a, b) => +new Date(b.date) - +new Date(a.date))
    const fresh = items.filter((i) => +new Date(i.date) >= cutoff)
    // A quiet source still shows its latest two.
    return (fresh.length >= 2 ? fresh : items.slice(0, 2)).slice(0, PER_SOURCE)
  } catch {
    return null
  }
}

export async function getNews(): Promise<NewsFeed> {
  const results = await Promise.all(SOURCES.map(readSource))
  const seen = new Set<string>()
  const items: NewsItem[] = []
  for (const list of results) {
    for (const item of list ?? []) {
      const key = item.title.toLowerCase().replace(/\W+/g, ' ').trim()
      if (seen.has(item.link) || seen.has(key)) continue
      seen.add(item.link)
      seen.add(key)
      items.push(item)
    }
  }
  items.sort((a, b) => +new Date(b.date) - +new Date(a.date))
  return {
    items,
    sources: SOURCES.map((s, i) => ({ ...s, ok: results[i] !== null, count: results[i]?.length ?? 0 })),
    fetchedAt: new Date().toISOString(),
  }
}
