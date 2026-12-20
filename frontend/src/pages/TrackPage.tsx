import { useQuery } from '@tanstack/react-query'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { DataSourceNote } from '../components/DataSourceNote'
import { Reveal } from '../components/Reveal'
import { ArrowRightIcon, ClockIcon, CompassIcon, MapPinIcon, RouteIcon } from '../components/Icons'
import { usePageTitle } from '../hooks/usePageTitle'
import { webglAvailable } from '../hooks/useWebGL'
import { ApiError } from '../services/api'
import { getTracking } from '../services/tracking'
import { formatLongDate } from '../utils/format'

const RouteMap = lazy(() => import('../components/RouteMap'))
const Route3D = lazy(() => import('../components/Route3D'))

const time = (iso?: string) => (iso ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date(iso)) : '')
const stamp = (iso: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(iso))

export function TrackPage() {
  const { trainId = '' } = useParams()
  const [view, setView] = useState<'text' | 'map' | '3d'>('text')
  const q = useQuery({ queryKey: ['tracking', trainId], queryFn: () => getTracking(trainId), retry: false, refetchInterval: 30000 })
  const t = q.data
  const gl = useMemo(() => webglAvailable(), [])
  usePageTitle(t ? `Track ${t.trainName}` : 'Train tracking')

  useEffect(() => { if (t) announce(t.description) }, [t?.status, t?.lastStation?.code, t?.nextStation?.code, t?.atStation]) // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isPending) {
    return (
      <div role="status" aria-label="Loading tracking" className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="skeleton h-10 w-72" />
        <div className="skeleton mt-6 h-48 w-full" />
        <div className="skeleton mt-4 h-64 w-full" />
      </div>
    )
  }
  if (q.isError || !t) {
    const missing = q.error instanceof ApiError && q.error.status === 404
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <p className="eyebrow"><RouteIcon /> Train tracking</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold">{missing ? 'We could not find that train' : 'Tracking is temporarily unavailable'}</h1>
        <p className="mt-3 text-muted">{q.error instanceof ApiError ? q.error.message : 'Please try again in a moment.'}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={() => void q.refetch()}>Try again</button>
          <Link to="/track" className="btn btn-secondary">Find another train</Link>
        </div>
      </div>
    )
  }

  const delay = t.delayMinutes === 0 ? 'On time' : `${t.delayMinutes} ${t.delayMinutes === 1 ? 'minute' : 'minutes'} late`
  const progress = Math.max(0, Math.min(100, t.progressPercent))
  const passed = t.stops.filter((s) => s.state === 'PASSED').length

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/track" className="hover:text-brand">Live board</Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink">{t.trainNumber}</span>
      </nav>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow"><span className="live-dot" aria-hidden="true" /> Live tracking</p>
          <h1 className="mt-3 display-2 break-words">{t.trainName}</h1>
          <p className="mt-2 text-lg text-muted">Train {t.trainNumber}, run of {formatLongDate(t.runDate)}</p>
        </div>
        <span className="chip tnum">{Math.round(progress)}% complete</span>
      </header>

      <p className="mt-5 rounded-2xl border-2 border-warn px-4 py-3 font-semibold" role="note">{t.modeLabel}</p>

      <Reveal className="mt-6">
        <section className="card" aria-labelledby="where-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="where-title" className="font-display text-xl font-bold">Where is the train?</h2>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${t.delayMinutes === 0 ? 'border-ok text-ok' : 'border-warn text-warn'}`}>
              {delay}
            </span>
          </div>
          <p className="mt-3 text-lg">{t.description}</p>

          <div className="mt-5 rounded-2xl border border-line bg-raised p-4">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{t.lastStation ? t.lastStation.name : 'Not departed yet'}</span>
              <span>{t.nextStation ? t.nextStation.name : 'Journey complete'}</span>
            </div>
            <div className="route-line glow mt-2"><span style={{ width: `${progress}%` }} /></div>
            <p className="mt-1.5 text-right text-xs font-semibold tnum">{Math.round(progress)}%</p>
          </div>

          <dl className="mt-4 grid gap-4 rounded-2xl border border-line bg-raised p-4 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Status</dt><dd className="mt-0.5 font-semibold">{t.statusLabel}</dd></div>
            <div><dt className="text-sm text-muted">Last updated</dt><dd className="mt-0.5 font-semibold">{stamp(t.lastUpdated)}</dd></div>
            <div><dt className="text-sm text-muted">Last station</dt><dd className="mt-0.5 font-semibold">{t.lastStation ? t.lastStation.name : 'Not left the first station yet'}</dd></div>
            <div><dt className="text-sm text-muted">Next station</dt><dd className="mt-0.5 font-semibold">{t.nextStation ? `${t.nextStation.name}, expected ${time(t.nextStation.estimatedArrival)}` : 'None. The journey is complete.'}</dd></div>
          </dl>

          <button type="button" className="btn btn-secondary mt-5" onClick={() => void q.refetch()} disabled={q.isFetching}>
            {q.isFetching ? 'Refreshing' : 'Refresh now'}
          </button>
          <p className="mt-2 text-sm text-muted">This page refreshes by itself every 30 seconds.</p>
        </section>
      </Reveal>

      <section className="mt-8" aria-labelledby="stations-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="stations-title" className="font-display text-xl font-bold">Stations on the route</h2>
          <p className="text-sm text-muted tnum">{passed} of {t.stops.length} passed</p>
        </div>
        <ol className="mt-4 space-y-2">
          {t.stops.map((s) => (
            <li
              key={s.code}
              className={`card flex gap-4 py-4 ${s.state === 'CURRENT' ? 'border-2 border-brand brand-tint' : ''}`}
            >
              <div aria-hidden="true" className="flex flex-col items-center pt-1">
                <span className={`h-3 w-3 rounded-full ${s.state === 'PASSED' ? 'bg-brand' : s.state === 'CURRENT' ? 'bg-accent ring-4 ring-accent' : 'border-2 border-line bg-surface'}`} />
                <span className="mt-1 w-px flex-1 bg-line" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-semibold">{s.name} <span className="font-normal text-muted">({s.code})</span></p>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${s.state === 'CURRENT' ? 'border-brand text-brand' : 'border-line text-muted'}`}>{s.stateLabel}</span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {s.estimatedArrival ? `Arrives ${time(s.estimatedArrival)}` : 'Starts here'}
                  {s.estimatedDeparture ? `${s.estimatedArrival ? ', ' : ' '}departs ${time(s.estimatedDeparture)}` : ', ends here'}
                  {s.delayMinutes > 0 ? `. ${s.delayMinutes} ${s.delayMinutes === 1 ? 'minute' : 'minutes'} late.` : '.'}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-labelledby="views-title">
        <h2 id="views-title" className="font-display text-xl font-bold">Map and 3D view</h2>
        <p className="mt-1 text-muted">Optional. Everything shown here is also written out above.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Choose a view">
          <button type="button" className="btn btn-secondary" aria-pressed={view === 'text'} onClick={() => setView('text')}>Text only</button>
          <button type="button" className="btn btn-secondary" aria-pressed={view === 'map'} onClick={() => setView('map')}><MapPinIcon /> Show map</button>
          <button type="button" className="btn btn-secondary" aria-pressed={view === '3d'} onClick={() => setView('3d')}><CompassIcon /> Show 3D view</button>
        </div>
        <div className="mt-4">
          {view !== 'text' && !gl && (
            <p role="status" className="card text-muted">The {view === 'map' ? 'map' : '3D view'} is not available on this device. The text above shows the same information.</p>
          )}
          {view === 'map' && gl && <Suspense fallback={<p role="status" className="text-muted">Loading the map.</p>}><RouteMap tracking={t} /></Suspense>}
          {view === '3d' && gl && <Suspense fallback={<p role="status" className="text-muted">Loading the 3D view.</p>}><Route3D tracking={t} /></Suspense>}
        </div>
      </section>

      <div className="mt-8"><DataSourceNote text={t.dataSource} /></div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/trains" className="btn btn-primary">Find another train <ArrowRightIcon /></Link>
        <Link to="/track" className="btn btn-secondary"><ClockIcon /> Back to the live board</Link>
      </div>
    </div>
  )
}
