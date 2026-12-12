import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="relative grid min-h-[100dvh] place-items-center overflow-hidden px-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(color-mix(in_oklch,var(--primary)_6%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--primary)_6%,transparent)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(50%_50%_at_50%_50%,black,transparent)]"
      />
      <div className="relative text-center">
        <p className="font-mono text-xs text-primary">error 404 / signal lost</p>
        <h1
          data-text="404"
          className="glitch mt-4 font-display text-[clamp(6rem,22vw,14rem)] font-bold leading-none tracking-[-0.03em] text-glow"
        >
          404
        </h1>
        <p className="mx-auto mt-4 max-w-[36ch] text-lg text-muted-foreground">
          This page drifted out of range. The agents could not find anything here.
        </p>
        <Link
          href="/"
          className="mt-10 inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_40px_-10px_var(--primary)] transition-[filter,scale] duration-300 hover:brightness-105 active:scale-[0.97]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </main>
  )
}
