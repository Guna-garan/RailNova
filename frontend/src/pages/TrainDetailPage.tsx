import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { DataSourceNote } from '../components/DataSourceNote'
import { Reveal } from '../components/Reveal'
import { ArrowRightIcon, ClockIcon, MapPinIcon, RouteIcon, TicketIcon } from '../components/Icons'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { getSchedule, getTrain } from '../services/trains'
import { formatLongDate, formatShortDate } from '../utils/format'

export function TrainDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const travelDate = params.get('date')
  const train = useQuery({ queryKey: ['train', id], queryFn: () => getTrain(id), retry: false })
  const schedule = useQuery({ queryKey: ['schedule', id], queryFn: () => getSchedule(id), retry: false })
  usePageTitle(train.data ? `${train.data.name}, train ${train.data.number}` : 'Train details')

  if (train.isPending) {
    return (
      <div role="status" aria-label="Loading train details" className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="skeleton h-10 w-2/3" />
        <div className="skeleton mt-6 h-96" />
      </div>
    )
  }

  if (train.isError || !train.data) {
    const missing = train.error instanceof ApiError && train.error.status === 404
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <p className="eyebrow"><TrainGlyph /> Train details</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold">{missing ? 'We could not find that train' : 'We could not load this train'}</h1>
        <p className="mt-3 text-muted">{missing ? 'It may no longer run.' : 'Please check your connection and try again.'}</p>
        <Link to="/trains" className="btn btn-primary mt-8">Search for trains</Link>
      </div>
    )
  }

  const t = train.data
  const first = t.stops[0]
  const last = t.stops[t.stops.length - 1]

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/trains" className="hover:text-brand">Train search</Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink">{t.number}</span>
      </nav>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow"><RouteIcon /> Train {t.number}</p>
          <h1 className="mt-3 display-2 break-words">{t.name}</h1>
          <p className="mt-2 text-lg text-muted">
            {t.trainType ?? 'Express'} · {first.name} to {last.name}
            {travelDate ? ` · ${formatLongDate(travelDate)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {travelDate && (
            <Link to={`/trains?from=${first.code}&to=${last.code}&date=${travelDate}`} className="btn btn-primary sheen">
              <TicketIcon /> Book for this date
            </Link>
          )}
          <Link to={`/track/${t.id}`} className="btn btn-secondary"><MapPinIcon /> Track this train</Link>
        </div>
      </header>

      <div className="mt-6"><DataSourceNote /></div>

      <Reveal as="section" className="mt-8" aria-labelledby="route-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="route-title" className="font-display text-2xl font-extrabold">Route and timetable</h2>
          <span className="chip"><ClockIcon /> {t.stops.length} stations</span>
        </div>
        <div className="mt-4 overflow-x-auto rounded-3xl border border-line">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <caption className="sr-only">Stations on the route of {t.name}, with arrival and departure times</caption>
            <thead className="bg-raised">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Station</th>
                <th scope="col" className="px-4 py-3 font-semibold">Arrives</th>
                <th scope="col" className="px-4 py-3 font-semibold">Departs</th>
                <th scope="col" className="px-4 py-3 font-semibold">Day</th>
                <th scope="col" className="px-4 py-3 font-semibold">Distance</th>
              </tr>
            </thead>
            <tbody>
              {t.stops.map((s, i) => (
                <tr key={s.order} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 font-medium">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${i === 0 || i === t.stops.length - 1 ? 'bg-brand' : 'border-2 border-line bg-surface'}`} />
                      {s.name} <span className="text-muted">{s.code}</span>
                    </span>
                  </th>
                  <td className="px-4 py-3 tnum">{s.arrival ?? 'Starts here'}</td>
                  <td className="px-4 py-3 tnum">{s.departure ?? 'Ends here'}</td>
                  <td className="px-4 py-3">Day {s.dayOffset + 1}</td>
                  <td className="px-4 py-3 tnum">{Math.round(s.distanceKm)} km</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Reveal as="section" aria-labelledby="classes-title">
          <h2 id="classes-title" className="font-display text-2xl font-extrabold">Classes</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {t.classes.map((c) => <li key={c.code} className="chip">{c.name} ({c.code})</li>)}
          </ul>
        </Reveal>

        <Reveal as="section" aria-labelledby="runs-title">
          <h2 id="runs-title" className="font-display text-2xl font-extrabold">Upcoming running days</h2>
          {schedule.isPending && <p className="mt-4 text-muted" role="status">Loading running days.</p>}
          {schedule.data && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {schedule.data.upcoming.map((r) => (
                <li key={r.date} className="chip">{formatShortDate(r.date)}{r.status === 'CANCELLED' ? ', cancelled' : ''}</li>
              ))}
            </ul>
          )}
        </Reveal>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/trains" className="btn btn-secondary">Back to train search <ArrowRightIcon /></Link>
      </div>
    </div>
  )
}

function TrainGlyph() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="13" rx="3" /><path d="M5 16h14M7 21l2-4M17 21l-2-4M8 8h8M9 11h.01M15 11h.01" /></svg>
}
