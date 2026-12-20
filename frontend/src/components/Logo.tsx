import { Link } from 'react-router-dom'

/** The RailNova mark: a rail pair crossing inside a signal-lit tile. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-2xl border bg-raised logo-tile"
      style={{ width: size, height: size, boxShadow: '0 0 24px -8px rgb(var(--c-glow) / .8)' }}
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <path d="M8 3v18M16 3v18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-brand" />
        <path d="M6 7h12M6 12h12M6 17h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" className="text-ink" />
        <circle cx="16" cy="6" r="2.2" fill="currentColor" className="text-accent" />
      </svg>
    </span>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5 rounded-xl" aria-label="RailNova home">
      <LogoMark />
      {!compact && (
        <span className="font-display text-lg font-extrabold tracking-tight text-ink">
          Rail<span className="text-brand">Nova</span>
        </span>
      )}
    </Link>
  )
}
