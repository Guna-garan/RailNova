import { Link } from 'react-router-dom'
import type { BookSummary, TrainResult } from '../types/api'
import { useT } from '../i18n/useT'
import { ArrowRightIcon, BoltIcon, ClockIcon, RouteIcon } from './Icons'
import { formatDuration, formatInr, formatShortDate } from '../utils/format'

function summaryFor(t: TrainResult, className: string): BookSummary {
  return { trainName: t.name, number: t.number, depName: t.departure.name, depTime: t.departure.time, arrName: t.arrival.name, arrTime: t.arrival.time, className, date: t.departureDate }
}

function availabilityTone(label: string) {
  if (label === 'Sold out') return { cls: 'text-danger border-danger', glyph: 'Not available:' }
  if (label === 'Few seats left') return { cls: 'text-warn border-warn', glyph: 'Limited:' }
  return { cls: 'text-ok border-ok', glyph: 'Open:' }
}

export function TrainResultCard({ train }: { train: TrainResult }) {
  const titleId = `train-${train.trainId}`
  const t = useT()
  const openClasses = train.classes.filter((c) => c.availableSeats > 0)
  const cheapest = openClasses.length ? Math.min(...openClasses.map((c) => c.estimatedFare)) : null

  return (
    <article className="card card-hover" aria-labelledby={titleId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={titleId} className="font-display text-xl font-bold leading-tight">{train.name}</h3>
          <p className="mt-1 text-sm text-muted">
            Train {train.number}{train.trainType ? ` · ${train.trainType}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip tnum"><ClockIcon /> Journey time {formatDuration(train.durationMinutes)}</span>
          {cheapest !== null && (
            <span className="chip tnum">from {formatInr(cheapest)}</span>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-raised p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div>
            <p className="stat-num text-2xl sm:text-3xl">{train.departure.time}</p>
            <p className="mt-1 truncate font-medium text-ink">{train.departure.name}</p>
            <p className="text-sm text-muted">{formatShortDate(train.departureDate)}</p>
          </div>
          <div aria-hidden="true" className="w-16 sm:w-28">
            <div className="flex items-center">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />
              <span className="route-line mx-1 flex-1"><span style={{ width: '38%' }} /></span>
              <span className="h-2.5 w-2.5 rounded-full border-2 border-brand" />
            </div>
            <p className="mt-1.5 text-center text-[10px] font-semibold uppercase tracking-widest text-muted">Direct</p>
          </div>
          <div className="text-right">
            <p className="stat-num text-2xl sm:text-3xl">{train.arrival.time}</p>
            <p className="mt-1 truncate font-medium text-ink">{train.arrival.name}</p>
            <p className="text-sm text-muted">{formatShortDate(train.arrivalDate)}</p>
          </div>
        </div>
      </div>

      <h4 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-[0.12em] text-muted">{t('results.classes')}</h4>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {train.classes.map((c) => {
          const tone = availabilityTone(c.availability)
          return (
            <li key={c.code} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-muted">{c.code}</p>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone.cls}`}>
                  <span className="sr-only">{tone.glyph} </span>
                  {c.availability}{c.availableSeats > 0 ? `, ${c.availableSeats} seats` : ''}
                </span>
              </div>
              <p className={`mt-3 text-sm font-medium ${tone.cls.split(' ')[0]}`}>
                {c.availableSeats > 0 ? 'Seats can be held now' : 'No seats in this quota'}
              </p>
              <p className="mt-1 stat-num text-lg">{formatInr(c.estimatedFare)} <span className="text-sm font-normal text-muted">{t('results.estimated')}</span></p>
              {c.availableSeats > 0 ? (
                <Link
                  to={`/book?schedule=${train.scheduleId}&class=${c.code}&from=${train.departure.code}&to=${train.arrival.code}`}
                  state={{ summary: summaryFor(train, c.name) }}
                  className="btn btn-primary mt-3 w-full justify-between"
                >
                  {t('results.book')} {c.code}<span className="sr-only"> {c.name} on {train.name}</span>
                  <ArrowRightIcon />
                </Link>
              ) : (
                <span className="btn mt-3 w-full cursor-not-allowed justify-center border border-line bg-raised text-sm text-muted" aria-disabled="true">
                  No seats available
                </span>
              )}
              <Link
                to={`/fastpass/new?schedule=${train.scheduleId}&class=${c.code}&from=${train.departure.code}&to=${train.arrival.code}`}
                state={{ summary: summaryFor(train, c.name) }}
                className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 text-sm font-semibold text-brand hover:underline"
              >
                <BoltIcon /> Prepare FastPass<span className="sr-only"> in {c.name} on {train.name}</span>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to={`/trains/${train.trainId}?date=${train.departureDate}`} className="btn btn-secondary">
          {t('results.view')}<span className="sr-only"> {train.name}</span>
        </Link>
        <Link to={`/track/${train.trainId}`} className="btn btn-ghost">
          <RouteIcon /> Track live
        </Link>
      </div>
    </article>
  )
}
