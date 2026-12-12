import { About } from '@/components/portfolio/about'
import { Contact } from '@/components/portfolio/contact'
import { LatestNews } from '@/components/news/latest-news'
import { Hero } from '@/components/portfolio/hero'
import { Lab } from '@/components/portfolio/lab'
import { OpenSource } from '@/components/portfolio/open-source'
import { Services } from '@/components/portfolio/services'
import { SideProjects } from '@/components/portfolio/side-projects'
import { SiteNav } from '@/components/portfolio/site-nav'
import { TechMarquee } from '@/components/portfolio/tech-marquee'
import { Work } from '@/components/portfolio/work'
import { AgentSwarm } from '@/components/swarm/agent-swarm'

// News feeds are read again every 30 minutes, GitHub every hour.
export const revalidate = 1800

export default function Page() {
  return (
    <div data-swarm-root className="relative overflow-x-clip">
      <SiteNav />
      <main id="main">
        <Hero />
        <TechMarquee />
        <Work />
        <Lab />
        <SideProjects />
        <About />
        <Services />
        <OpenSource />
        <LatestNews />
        <Contact />
      </main>
      <AgentSwarm />
    </div>
  )
}
