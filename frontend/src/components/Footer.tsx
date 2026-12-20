import { Link } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { ArrowUpRightIcon, BoltIcon, RouteIcon, TicketIcon } from './Icons'
import { LogoMark } from './Logo'

const COLUMNS = [
  {
    title: 'Book',
    links: [
      { label: 'Reserved tickets', to: '/trains' },
      { label: 'Unreserved tickets', to: '/unreserved' },
      { label: 'Platform tickets', to: '/platform' },
      { label: 'FastPass for Tatkal', to: '/fastpass' },
    ],
  },
  {
    title: 'Live & tools',
    links: [
      { label: 'Live train board', to: '/track' },
      { label: '2D live map', to: '/track' },
      { label: '3D route view', to: '/track' },
      { label: 'My journeys', to: '/dashboard' },
    ],
  },
  {
    title: 'Passenger care',
    links: [
      { label: 'Passenger assistance', to: '/help' },
      { label: 'Accessibility settings', to: '/help#accessibility' },
      { label: 'How Tatkal works', to: '/help#tatkal' },
      { label: 'Account security', to: '/help#security' },
    ],
  },
]

export function Footer() {
  const t = useT()
  return (
    <footer className="relative mt-20 overflow-hidden border-t border-line">
      <div aria-hidden="true" className="panel-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative mx-auto max-w-7xl px-4 pb-28 pt-14 sm:px-6 md:pb-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2.2fr]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={42} />
              <p className="font-display text-2xl font-extrabold tracking-tight">Rail<span className="text-brand">Nova</span></p>
            </div>
            <p className="mt-4 max-w-sm text-muted">{t('footer.tagline')}</p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
              <span className="live-dot" aria-hidden="true" />
              Prototype timetable · Sandbox payments
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-ink">{col.title}</h2>
                <ul aria-label={`${col.title} links`} className="mt-4 space-y-1">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link to={l.to} className="inline-flex min-h-[36px] items-center text-sm text-muted transition-colors hover:text-brand">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-12 divider" />
        <div className="mt-6 flex flex-col gap-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} RailNova. A passenger experience prototype.</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5"><TicketIcon /> Sandbox payments</span>
            <span className="inline-flex items-center gap-1.5"><RouteIcon /> Live feed, simulation fallback</span>
            <span className="inline-flex items-center gap-1.5"><BoltIcon /> WCAG 2.2 AA target</span>
          </p>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Timetables, availability and fares are sample data, not official railway information. Live tracking uses
          positions when an authorised feed supplies them; otherwise it shows a clearly labelled timetable projection.
          Real money is never taken.
        </p>
        <Link to="/help" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          Read how RailNova handles data and payments <ArrowUpRightIcon />
        </Link>
      </div>
    </footer>
  )
}
