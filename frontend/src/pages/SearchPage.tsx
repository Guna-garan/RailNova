import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { BookingTabs } from '../components/BookingTabs'
import { DataSourceNote } from '../components/DataSourceNote'
import { Reveal } from '../components/Reveal'
import { SearchForm } from '../components/SearchForm'
import { TrainResultCard } from '../components/TrainResultCard'
import { SearchIcon, TrainIcon } from '../components/Icons'
import { usePageTitle } from '../hooks/usePageTitle'
import { useStation } from '../hooks/useStation'
import { ApiError } from '../services/api'
import { searchTrains } from '../services/trains'
import { CLASS_OPTIONS, TIME_WINDOWS, addDaysIso, formatLongDate, formatShortDate, todayInIndia } from '../utils/format'

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const from = (params.get('from') ?? '').toUpperCase()
  const to = (params.get('to') ?? '').toUpperCase()
  const date = params.get('date') ?? ''
  const travelClass = params.get('class') ?? ''
  const time = params.get('time') ?? ''
  const sort = params.get('sort') ?? 'departure'
  const hasQuery = Boolean(from && to && date)
  const window = TIME_WINDOWS[time]

  const fromStation = useStation(hasQuery ? from : '')
  const toStation = useStation(hasQuery ? to : '')
  const ready = !hasQuery || (fromStation !== undefined && toStation !== undefined)

  const query = useQuery({
    queryKey: ['search', from, to, date, travelClass, time, sort],
    queryFn: () => searchTrains({ from, to, date, travelClass: travelClass || undefined, departFrom: window?.from, departTo: window?.to, sort }),
    enabled: hasQuery,
    retry: false,
  })
  const data = query.data
  const heading = data ? `Trains from ${data.fromName} to ${data.toName}` : 'Find your train'
  usePageTitle(data ? `${data.fromName} to ${data.toName}` : 'Find trains')

  useEffect(() => {
    if (data) announce(`${data.total} ${data.total === 1 ? 'train' : 'trains'} found from ${data.fromName} to ${data.toName} on ${formatLongDate(data.journeyDate)}.`)
  }, [data])
  useEffect(() => {
    if (query.error) announce(query.error instanceof ApiError ? query.error.message : 'We could not load trains.', 'assertive')
  }, [query.error])

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }

  const hasFilters = Boolean(travelClass || time || sort !== 'departure')

  // Same-day services that have already departed are hidden by the API, so an empty
  // result in the evening is normal. Offer the next day in one click, with no faked data.
  const searchedDay = date || todayInIndia()
  const nextDate = addDaysIso(searchedDay, 1)
  const canTryNextDate = Boolean(date) && nextDate <= addDaysIso(todayInIndia(), 60)
  const searchedToday = searchedDay === todayInIndia()
  function showNextDate() {
    const next = new URLSearchParams(params)
    next.set('date', nextDate)
    setParams(next, { replace: true })
    announce(`Showing trains for ${formatLongDate(nextDate)}.`)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <BookingTabs />

      <header className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow"><SearchIcon /> Journey planner</p>
          <h1 className="mt-3 display-2 break-words">{heading}</h1>
          {data && (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
              <span>{formatLongDate(data.journeyDate)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5"><TrainIcon /> {data.total} {data.total === 1 ? 'service' : 'services'}</span>
            </p>
          )}
        </div>
      </header>

      <Reveal className="mt-7">
        {ready ? (
          <SearchForm
            key={`${from}-${to}-${date}`}
            initialFrom={hasQuery ? fromStation : null}
            initialTo={hasQuery ? toStation : null}
            initialDate={date || undefined}
          />
        ) : (
          <div className="skeleton h-64" role="status" aria-label="Loading station details" />
        )}
      </Reveal>

      {hasQuery && (
        <section className="mt-10" aria-labelledby="results-title" aria-busy={query.isFetching}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Results</p>
              <h2 id="results-title" className="mt-2 font-display text-2xl font-extrabold">
                {data ? `${data.total} ${data.total === 1 ? 'train' : 'trains'} found` : 'Checking the timetable'}
              </h2>
            </div>
            {data && (
              <p className="text-sm text-muted">
                Fares are estimates. Seat counts refresh with every search.
              </p>
            )}
          </div>

          <div className="mt-5 rounded-3xl border border-line bg-surface p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="filter-class" className="mb-1 block text-sm font-semibold">Class</label>
                <select id="filter-class" className="field" value={travelClass} onChange={(e) => setFilter('class', e.target.value)}>
                  <option value="">All classes</option>
                  {CLASS_OPTIONS.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="filter-time" className="mb-1 block text-sm font-semibold">Departure time</label>
                <select id="filter-time" className="field" value={time} onChange={(e) => setFilter('time', e.target.value)}>
                  <option value="">Any time</option>
                  {Object.entries(TIME_WINDOWS).map(([k, w]) => <option key={k} value={k}>{w.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="filter-sort" className="mb-1 block text-sm font-semibold">Sort by</label>
                <select id="filter-sort" className="field" value={sort} onChange={(e) => setFilter('sort', e.target.value === 'departure' ? '' : e.target.value)}>
                  <option value="departure">Earliest departure</option>
                  <option value="duration">Shortest journey</option>
                </select>
              </div>
            </div>
            {hasFilters && (
              <button
                type="button"
                className="btn btn-ghost mt-3 min-h-[40px] px-2 text-sm"
                onClick={() => setParams(new URLSearchParams({ from, to, date }), { replace: true })}
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="mt-4"><DataSourceNote text={data?.dataSource} /></div>

          <div className="mt-6 space-y-5">
            {query.isPending && (
              <div role="status" aria-label="Loading trains" className="space-y-5">
                <div className="skeleton h-64" /><div className="skeleton h-64" />
              </div>
            )}

            {query.isError && (
              <div className="card border-2 border-danger">
                <p className="text-lg font-semibold">{query.error instanceof ApiError ? query.error.message : 'We could not load trains.'}</p>
                <p className="mt-1 text-sm text-muted">Your search is still here. Check your connection and try again.</p>
                <button type="button" className="btn btn-primary mt-4" onClick={() => void query.refetch()}>Try again</button>
              </div>
            )}

            {data && data.total === 0 && (
              <div className="card">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><TrainIcon /></span>
                <p className="mt-4 text-lg font-semibold">No trains found for these choices.</p>
                <p className="mt-2 max-w-xl text-muted">
                  {searchedToday
                    ? 'Trains that have already departed today are not shown. Try tomorrow, another date, or remove a filter.'
                    : 'Try another date, remove a filter, or check that the trains run in the direction you picked.'}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {canTryNextDate && (
                    <button type="button" className="btn btn-primary" onClick={showNextDate}>
                      Show trains for {formatShortDate(nextDate)}
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={() => document.getElementById('journey-date')?.focus()}>Choose another date</button>
                  {hasFilters && (
                    <button type="button" className="btn btn-ghost" onClick={() => setParams(new URLSearchParams({ from, to, date }), { replace: true })}>Remove filters</button>
                  )}
                </div>
              </div>
            )}

            {data?.results.map((t) => <TrainResultCard key={t.scheduleId} train={t} />)}
          </div>
        </section>
      )}
    </div>
  )
}
