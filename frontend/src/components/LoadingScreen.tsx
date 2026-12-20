import { useEffect, useState } from 'react'
import { Logo } from './Logo'

/**
 * Branded initial splash/loading screen shown while RailNova restores the session
 * and hydrates the first route. Fades out smoothly once ready so users experience
 * no layout jump or abrupt flash.
 */
export function LoadingScreen({ ready }: { ready: boolean }) {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => setHidden(true), 360)
    return () => window.clearTimeout(timer)
  }, [ready])

  if (hidden) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading RailNova"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-page px-6 text-center transition-opacity ${
        ready ? 'rail-loader-exit' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 notfound-glow"
      />

      <div className="relative flex flex-col items-center">
        <div className="rounded-3xl border border-line bg-surface/90 p-5 shadow-soft backdrop-blur">
          <Logo />
        </div>

        <p className="mt-6 font-display text-xl font-bold tracking-tight text-ink">
          Preparing your journey
        </p>
        <p className="mt-1.5 text-sm text-muted">
          Connecting to live railway services…
        </p>

        <div className="mt-6 w-60 max-w-full" aria-hidden="true">
          <div className="rail-loader-track">
            <span className="rail-loader-runner" />
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-brand"
                style={{ animation: 'rail-pulse-dot 1.3s ease-in-out infinite' }}
              />
              Routes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-accent"
                style={{ animation: 'rail-pulse-dot 1.3s ease-in-out 0.25s infinite' }}
              />
              Tracking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-ok"
                style={{ animation: 'rail-pulse-dot 1.3s ease-in-out 0.5s infinite' }}
              />
              Ready
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
