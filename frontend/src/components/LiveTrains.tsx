import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getLiveBoard } from '../services/tracking'
import { ArrowRightIcon, ClockIcon, MapPinIcon, RouteIcon } from './Icons'
import { LineReveal } from './LineReveal'
import { TextReveal } from './TextReveal'

const istTime = (iso?: string) =>
  iso ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date(iso)) : ''

function delayLabel(minutes: number) {
  if (minutes <= 0) return { text: 'On time', tone: 'text-ok' }
  return { text: `+${minutes} min`, tone: minutes > 15 ? 'text-danger' : 'text-warn' }
}

/** The live network board: every train moving right now, with a clear source label. */
export function LiveTrains({ limit = 6, compact = false }: { limit?: number; compact?: boolean }) {
  const q = useQuery({
    queryKey: ['live-board', limit],
    queryFn: () => getLiveBoard(limit),
    refetchInterval: 25_000,
    staleTime: 10_000,
    retry: 1,
  })
  const board = q.data

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow"><span className="live-dot" aria-hidden="true" /> Live network</p>
          <LineReveal as="h2" className="mt-3 display-2" lines={['Trains on the move']} delay={60} />
          <TextReveal
            as="p"
            className="mt-2 max-w-xl text-muted"
            text="Positions update by themselves every 25 seconds. Open any train for the 2D map, the 3D route view and every station time."
          />
        </div>
        <Link to="/track" className="btn btn-secondary">
          Full live board <ArrowRightIcon />
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {q.isPending && Array.from({ length: compact ? 3 : 6 }, (_, i) => (
          <div key={i} className="skeleton h-[186px]" role="status" aria-label="Loading live trains" />
        ))}

        {q.isError && (
          <div className="card sm:col-span-2 xl:col-span-3">
            <p className="font-semibold">The live board could not be reached.</p>
            <p className="mt-1 text-sm text-muted">Train search still works. This board will try again automatically.</p>
            <button type="button" className="btn btn-secondary mt-4" onClick={() => void q.refetch()}>Try again</button>
          </div>
        )}

        {board && board.trains.length === 0 && (
          <div className="card sm:col-span-2 xl:col-span-3">
            <p className="font-semibold">No trains are running at this moment.</p>
            <p className="mt-1 text-sm text-muted">Services appear here from their first departure until they reach the last station.</p>
            <Link to="/trains" className="btn btn-primary mt-4">Plan a journey</Link>
          </div>
        )}

        {board?.trains.map((t) => {
          const delay = delayLabel(t.delayMinutes)
          const progress = Math.max(2, Math.min(100, t.progressPercent))
          return (
            <Link
              key={`${t.trainId}-${t.runDate}`}
              to={`/track/${t.trainId}`}
              className="card card-hover group flex flex-col gap-4 p-5"
              aria-label={`Track ${t.trainName}, train ${t.trainNumber}. ${t.statusLabel}. ${delay.text}.`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold leading-tight">{t.trainName}</p>
                  <p className="mt-0.5 text-xs text-muted">Train {t.trainNumber} · {t.runDate.split('-').reverse().join('/')}</p>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${t.delayMinutes === 0 ? 'border-ok text-ok' : 'border-warn text-warn'}`}>
                  {delay.text}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="truncate">{t.fromName}</span>
                  <span className="truncate text-right">{t.toName}</span>
                </div>
                <div className="route-line glow mt-2">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex min-w-0 items-center gap-1 text-muted">
                    <MapPinIcon /> <span className="truncate">{t.atStation ? `At ${t.lastStation}` : t.lastStation ? `${t.lastStation} → ${t.nextStation ?? 'destination'}` : 'Departing soon'}</span>
                  </span>
                  <span className="tnum shrink-0 font-semibold text-ink">{Math.round(t.progressPercent)}%</span>
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <ClockIcon /> {t.nextArrival ? `Next ${istTime(t.nextArrival)}` : t.statusLabel}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-brand">
                  Track <ArrowRightIcon />
                </span>
              </div>
            </Link>
          )
        })}
      </div>

      {board && (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><RouteIcon /> {board.trainsRunning} running now</span>
          <span aria-hidden="true">·</span>
          <span>{board.modeLabel}</span>
          <span aria-hidden="true">·</span>
          <span>Updated {istTime(board.generatedAt)} IST</span>
        </p>
      )}
    </div>
  )
}
