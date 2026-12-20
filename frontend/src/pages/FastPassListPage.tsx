import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRightIcon, BoltIcon, ClockIcon, UsersIcon } from '../components/Icons'
import { Reveal } from '../components/Reveal'
import { usePageTitle } from '../hooks/usePageTitle'
import { listPlans } from '../services/fastpass'
import { formatShortDate } from '../utils/format'
import { FASTPASS_PROMISE } from './FastPassNewPage'

const WORDS = { WAITING: 'Waiting for booking to open', OPEN: 'Booking is open', CLOSED: 'Closed' }
const TONE = { WAITING: 'border-warn text-warn', OPEN: 'border-ok text-ok', CLOSED: 'border-line text-muted' }

export function FastPassListPage() {
  usePageTitle('FastPass')
  const q = useQuery({ queryKey: ['fastpass-list'], queryFn: listPlans, retry: false })
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow"><BoltIcon /> FastPass</p>
          <h1 className="mt-3 display-2">FastPass plans</h1>
          <p className="mt-2 max-w-2xl text-lg text-muted">Prepare your Tatkal journey in advance, then finish booking the moment it opens.</p>
        </div>
        <Link to="/trains" className="btn btn-primary">Prepare a plan <ArrowRightIcon /></Link>
      </header>

      <p className="mt-5 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">{FASTPASS_PROMISE}</p>

      {q.isPending && <div className="skeleton mt-6 h-28" role="status" aria-label="Loading your plans" />}

      {q.data && q.data.length === 0 && (
        <div className="card mt-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><BoltIcon /></span>
          <p className="mt-4 text-muted">You have no FastPass plans. Search for a train and choose FastPass for the class you want.</p>
          <Link to="/trains" className="btn btn-primary mt-4">Search for trains</Link>
        </div>
      )}

      {q.data && q.data.length > 0 && (
        <ul className="mt-6 space-y-4">
          {q.data.map((p) => (
            <li key={p.id}>
              <Reveal className="card card-hover">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold leading-tight">{p.trainName}, {p.departure.name} to {p.arrival.name}</h2>
                    <p className="mt-1 text-muted">{formatShortDate(p.departure.date)}, {p.className}, {p.passengers.length} {p.passengers.length === 1 ? 'passenger' : 'passengers'}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${TONE[p.status]}`}>{WORDS[p.status]}</span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
                  <span className="inline-flex items-center gap-1.5"><ClockIcon /> {p.status === 'OPEN' ? 'Open now' : 'Opens before departure'}</span>
                  <span className="inline-flex items-center gap-1.5"><UsersIcon /> {p.passengers.length} prepared</span>
                </div>
                <Link to={`/fastpass/${p.id}`} className="btn btn-secondary mt-4 justify-between">
                  Open plan<span className="sr-only"> for {p.trainName}</span> <ArrowRightIcon />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
