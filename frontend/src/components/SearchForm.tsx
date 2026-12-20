import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Station } from '../types/api'
import { formatShortDate, addDaysIso, todayInIndia } from '../utils/format'
import { useT } from '../i18n/useT'
import { announce } from './Announcer'
import { SwapIcon } from './Icons'
import { StationPicker } from './StationPicker'
import { UiverseButton } from './UiverseButton'

interface Props {
  initialFrom?: Station | null
  initialTo?: Station | null
  initialDate?: string
  /** Renders without the outer card, for the hero search deck. */
  embedded?: boolean
}

const MAX_DAYS_AHEAD = 60

export function SearchForm({ initialFrom = null, initialTo = null, initialDate, embedded = false }: Props) {
  const navigate = useNavigate()
  const t = useT()
  // The search API compares dates in India Standard Time, so the picker does too.
  const todayIso = todayInIndia()
  const maxIso = addDaysIso(todayIso, MAX_DAYS_AHEAD)
  const [from, setFrom] = useState<Station | null>(initialFrom)
  const [to, setTo] = useState<Station | null>(initialTo)
  const [date, setDate] = useState(initialDate ?? todayIso)
  const [errors, setErrors] = useState<{ from?: string; to?: string; date?: string }>({})
  const formRef = useRef<HTMLFormElement>(null)

  const quickDates = Array.from({ length: 5 }, (_, i) => addDaysIso(todayIso, i))

  function swap() {
    setFrom(to); setTo(from)
    announce('From and to stations swapped.')
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!from) next.from = 'Choose a departure station from the list.'
    if (!to) next.to = 'Choose a destination station from the list.'
    if (from && to && from.code === to.code) next.to = 'Choose a different station from the departure station.'
    if (!date) next.date = 'Choose a journey date.'
    else if (date < todayIso) next.date = 'Choose today or a later date.'
    else if (date > maxIso) next.date = `Bookings open up to ${MAX_DAYS_AHEAD} days ahead.`
    setErrors(next)
    const firstId = next.from ? 'from-station' : next.to ? 'to-station' : next.date ? 'journey-date' : null
    if (firstId) {
      document.getElementById(firstId)?.focus()
      announce(`Please fix ${Object.keys(next).length} detail${Object.keys(next).length > 1 ? 's' : ''} before searching.`, 'assertive')
      return
    }
    navigate(`/trains?from=${from!.code}&to=${to!.code}&date=${date}`)
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      aria-label="Search trains"
      className={embedded ? 'p-4 sm:p-5' : 'card space-y-5'}
    >
      <div className="grid items-start gap-4 md:grid-cols-[1fr_auto_1fr] lg:grid-cols-[1fr_auto_1fr_0.8fr]">
        <StationPicker id="from-station" label={t('search.from')} value={from} onChange={setFrom} error={errors.from} />
        <button
          type="button"
          onClick={swap}
          className="btn btn-secondary w-[52px] self-end px-0 max-md:justify-self-start max-md:-mt-1 md:mt-7"
          aria-label={t('search.swap')}
        >
          <SwapIcon />
        </button>
        <StationPicker id="to-station" label={t('search.to')} value={to} onChange={setTo} error={errors.to} />

        <div>
          <label htmlFor="journey-date" className="mb-1 block text-base font-medium text-ink">{t('search.date')}</label>
          <input
            id="journey-date"
            type="date"
            className="field"
            min={todayIso}
            max={maxIso}
            value={date}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? 'journey-date-error' : undefined}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {errors.date && <p id="journey-date-error" className="mt-2 text-sm font-medium text-danger"><span className="sr-only">Error: </span>{errors.date}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('search.date')}>
          {quickDates.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={date === d}
              onClick={() => setDate(d)}
              className={`min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors ${date === d ? 'border-brand bg-brand text-on-brand' : 'border-line bg-raised text-muted hover:border-brand hover:text-ink'}`}
            >
              {d === todayIso ? 'Today' : formatShortDate(d)}
            </button>
          ))}
        </div>
        <UiverseButton type="submit" size="md" className="min-w-[190px]">
          {t('search.button')}
        </UiverseButton>
      </div>
    </form>
  )
}
