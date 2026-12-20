import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRightIcon, RouteIcon, SearchIcon, TrainIcon } from '../components/Icons'
import { Reveal } from '../components/Reveal'
import { usePageTitle } from '../hooks/usePageTitle'
import { useDebounced } from '../hooks/useDebounced'
import { lookupTrains } from '../services/tracking'

export function TrackSearchPage() {
  usePageTitle('Train tracking')
  const [text, setText] = useState('')
  const term = useDebounced(text.trim(), 250)
  const q = useQuery({ queryKey: ['lookup', term], queryFn: () => lookupTrains(term), enabled: term.length > 0, retry: false })

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <header>
        <p className="eyebrow"><RouteIcon /> Live board</p>
        <h1 className="mt-3 display-2">Train tracking</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Find a train by its number or name to see where it is. Every position is labelled live or simulated, so you
          always know which one you are looking at.
        </p>
      </header>

      <div className="card mt-7">
        <label htmlFor="train-q" className="mb-2 block text-base font-semibold">Train number or name</label>
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><SearchIcon /></span>
          <input
            id="train-q"
            className="field pl-12"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="For example RN001 or Madurai"
            autoComplete="off"
            aria-describedby="train-q-hint"
          />
        </div>
        <p id="train-q-hint" className="mt-2 text-sm text-muted">Results appear as you type. Choose a train to open its live page.</p>
        <p role="status" className="sr-only">{term && q.data ? `${q.data.length} trains found.` : q.isFetching ? 'Searching trains.' : ''}</p>
      </div>

      {q.isFetching && !q.data && <div className="skeleton mt-6 h-24" role="status" aria-label="Searching trains" />}
      {q.isError && <p className="card mt-6 text-muted">We could not search trains just now. Check your connection and try again.</p>}
      {q.data && q.data.length === 0 && (
        <div className="card mt-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><TrainIcon /></span>
          <p className="mt-4 text-lg font-semibold">No trains match that search.</p>
          <p className="mt-1 text-muted">Try a different number or a shorter name.</p>
        </div>
      )}
      {q.data && q.data.length > 0 && (
        <ul className="mt-6 space-y-3">
          {q.data.map((t) => (
            <li key={t.id}>
              <Reveal>
                <Link to={`/track/${t.id}`} className="card card-hover flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-raised text-brand"><TrainIcon /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-bold">{t.name}</span>
                    <span className="block text-muted">Train {t.number}</span>
                  </span>
                  <ArrowRightIcon />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/trains" className="btn btn-primary"><SearchIcon /> Search trains</Link>
        <Link to="/help#live" className="btn btn-secondary">How live tracking works</Link>
      </div>
    </div>
  )
}
