import type { Metadata, Viewport } from 'next'
import { Chakra_Petch, Geist, JetBrains_Mono } from 'next/font/google'
import { themeBootScript } from '@/lib/themes'
import './globals.css'
import { site } from '@/lib/site'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jbmono' })
const display = Chakra_Petch({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-chakra',
})

const description = `${site.fullName} (${site.handle}), an independent builder from ${site.location} shipping websites, online stores and AI agents.`

export const metadata: Metadata = {
  // Set NEXT_PUBLIC_SITE_URL to your live domain so social previews use absolute URLs.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: `${site.handle} | ${site.fullName}, Independent Builder`,
  description,
  openGraph: {
    type: 'website',
    title: `${site.handle} | ${site.fullName}, Independent Builder`,
    description,
    siteName: site.handle,
  },
  twitter: { card: 'summary_large_image', title: `${site.handle} | ${site.fullName}`, description },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#101114',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="lime"
      suppressHydrationWarning
      className={`bg-background ${geist.variable} ${mono.variable} ${display.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="font-sans antialiased">
        <a
          href="#main"
          className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  )
}
