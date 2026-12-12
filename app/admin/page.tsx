import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { AdminEditor } from '@/components/admin/admin-editor'
import { LoginForm } from '@/components/admin/login-form'
import { SESSION_COOKIE, adminConfigured, validSession } from '@/lib/admin/auth'
import { loadContent, loadLibrary } from '@/lib/admin/store'
import { site } from '@/lib/site'

/*
 * /admin: edit the site's content (content/site.json). See .env.example for the settings it needs.
 */

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: `Admin | ${site.handle}`,
  robots: { index: false, follow: false },
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 text-foreground">
      <div className="max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <h1 className="font-display text-lg font-semibold">{title}</h1>
        <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </main>
  )
}

export default async function AdminPage() {
  if (!adminConfigured()) {
    return (
      <Notice title="The admin panel is off">
        Set <code className="font-mono text-foreground">ADMIN_PASSWORD</code> (at least 8 characters) in the site&apos;s environment
        variables to turn it on. On Vercel: Project → Settings → Environment Variables, then redeploy.
      </Notice>
    )
  }

  const jar = await cookies()
  if (!validSession(jar.get(SESSION_COOKIE)?.value)) return <LoginForm handle={site.handle} />

  try {
    const [{ content, version, mode }, { library, version: libraryVersion }] = await Promise.all([loadContent(), loadLibrary()])
    return <AdminEditor initial={content} version={version} mode={mode} library={library} libraryVersion={libraryVersion} />
  } catch (e) {
    console.error('[admin] load failed', e)
    return (
      <Notice title="Could not load the content">
        The panel could not read <code className="font-mono text-foreground">content/site.json</code> or{' '}
        <code className="font-mono text-foreground">content/library.json</code> from GitHub. Check that{' '}
        <code className="font-mono text-foreground">GITHUB_TOKEN</code> can read the repository and that{' '}
        <code className="font-mono text-foreground">GITHUB_REPO</code> and <code className="font-mono text-foreground">GITHUB_BRANCH</code> are right.
      </Notice>
    )
  }
}
