import { Link } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import { ArrowRightIcon, CompassIcon, HomeIcon, MapPinIcon, SearchIcon, TrainIcon } from '../components/Icons'

export function NotFoundPage() {
  usePageTitle('404 — Page not found')

  return (
    <section
      aria-labelledby="not-found-heading"
      className="relative isolate mx-auto max-w-5xl overflow-hidden px-4 py-14 sm:px-6 sm:py-20"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 notfound-glow" />

      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface/85 p-6 shadow-soft backdrop-blur sm:p-10 lg:p-12">
        {/* Decorative railway track motif across the card header */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 120"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 w-full opacity-35"
          preserveAspectRatio="none"
        >
          <path
            d="M0 95 Q 200 15, 400 75 T 800 40"
            fill="none"
            stroke="var(--c-line)"
            strokeWidth="3"
          />
          <path
            d="M0 95 Q 200 15, 400 75 T 800 40"
            fill="none"
            stroke="var(--c-brand)"
            strokeWidth="2.5"
            className="signal-track-dash"
          />
          <circle cx="195" cy="48" r="6" fill="var(--c-brand)" />
          <circle cx="400" cy="75" r="7" fill="var(--c-accent)" />
          <circle cx="620" cy="52" r="5" fill="var(--c-brand)" />
        </svg>

        <div className="relative text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-raised px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand">
            <CompassIcon />
            <span>Signal lost · Off the timetable</span>
          </div>

          {/* Oversized gradient 404 with stylized rail badge */}
          <div className="mt-6 flex items-center justify-center gap-2 sm:gap-5" aria-hidden="true">
            <span className="notfound-digit font-display text-[5.5rem] font-extrabold leading-none tracking-tight sm:text-[8rem] lg:text-[9.5rem]">
              4
            </span>
            <span
              className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl border-2 border-brand/40 bg-raised text-brand shadow-soft sm:h-28 sm:w-28 lg:h-32 lg:w-32"
              style={{ animation: 'float-y 4s ease-in-out infinite' }}
            >
              <span className="scale-[2.1] sm:scale-[2.8]">
                <TrainIcon />
              </span>
            </span>
            <span className="notfound-digit font-display text-[5.5rem] font-extrabold leading-none tracking-tight sm:text-[8rem] lg:text-[9.5rem]">
              4
            </span>
          </div>

          <h1
            id="not-found-heading"
            className="mt-5 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-5xl"
          >
            This track doesn’t lead anywhere
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted sm:text-lg">
            Error 404 — The page you’re looking for may have departed, changed platforms, or the address might have a typo.
            Let’s get you back on the main line.
          </p>

          {/* Animated track divider */}
          <div className="mx-auto mt-7 w-64 max-w-full" aria-hidden="true">
            <div className="rail-loader-track">
              <span className="rail-loader-runner" />
            </div>
          </div>

          {/* Primary actions */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/" className="btn btn-primary sheen px-7">
              <HomeIcon /> Go to the home page
            </Link>
            <Link to="/track" className="btn btn-secondary px-6">
              <MapPinIcon /> Open live board
            </Link>
          </div>
        </div>

        {/* Helpful quick-navigation cards */}
        <div className="mt-10 grid gap-3 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
          <Link to="/trains" className="card card-hover flex items-center gap-4 p-4 text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-raised text-brand">
              <SearchIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Search trains</span>
              <span className="block truncate text-sm text-muted">Plan a new journey</span>
            </span>
            <ArrowRightIcon />
          </Link>

          <Link to="/track" className="card card-hover flex items-center gap-4 p-4 text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-raised text-accent">
              <MapPinIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Live train board</span>
              <span className="block truncate text-sm text-muted">Track running trains</span>
            </span>
            <ArrowRightIcon />
          </Link>

          <Link to="/help" className="card card-hover flex items-center gap-4 p-4 text-left sm:col-span-2 lg:col-span-1">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-raised text-ok">
              <CompassIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Passenger assistance</span>
              <span className="block truncate text-sm text-muted">Guides and FAQs</span>
            </span>
            <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  )
}
