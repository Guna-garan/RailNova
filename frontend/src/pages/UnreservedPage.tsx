import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { BookingTabs } from '../components/BookingTabs'
import { Choice } from '../components/Choice'
import { QuotePanel } from '../components/QuotePanel'
import { StationPicker } from '../components/StationPicker'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { createUnreserved, quoteUnreserved, type UnreservedBody } from '../services/ticketing'
import type { Station } from '../types/api'
import { newKey } from '../utils/idempotency'

export function UnreservedPage() {
  usePageTitle('Unreserved tickets')
  const navigate = useNavigate()
  const [from, setFrom] = useState<Station | null>(null)
  const [to, setTo] = useState<Station | null>(null)
  const [journeyKind, setKind] = useState('SINGLE')
  const [category, setCategory] = useState('ORDINARY')
  const [passengers, setPassengers] = useState(1)
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const attempt = useRef({ sig: '', key: newKey() })

  const ready = Boolean(from && to && from.code !== to.code)
  const body: UnreservedBody | null = ready
    ? { from: from!.code, to: to!.code, journeyKind: journeyKind as 'SINGLE' | 'RETURN', category: category as 'ORDINARY' | 'EXPRESS', passengers }
    : null
  const quote = useQuery({ queryKey: ['unreserved-quote', body], queryFn: () => quoteUnreserved(body!), enabled: ready, retry: false })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!from) next.from = 'Choose a departure station from the list.'
    if (!to) next.to = 'Choose a destination station from the list.'
    else if (from && from.code === to.code) next.to = 'Choose a different station from the departure station.'
    setErrors(next)
    if (next.from || next.to) {
      document.getElementById(next.from ? 'u-from' : 'u-to')?.focus()
      announce('Please choose both stations before continuing.', 'assertive')
      return
    }
    // The same choices reuse the same key, so pressing the button twice can never create two bookings.
    const sig = JSON.stringify(body)
    if (attempt.current.sig !== sig) attempt.current = { sig, key: newKey() }
    setBusy(true); setFormError('')
    try {
      const b = await createUnreserved(body!, attempt.current.key)
      announce('Your ticket booking has been created. Next, pay for it.')
      navigate(`/pay/${b.id}`)
    } catch (err) {
      const m = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'
      setFormError(m); announce(m, 'assertive')
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <BookingTabs />
      <h1 className="text-3xl font-extrabold sm:text-4xl">Unreserved tickets</h1>
      <p className="mt-2 text-lg text-muted">For travel without a reserved seat. You choose your stations, and your fare is worked out for you.</p>

      <form onSubmit={submit} noValidate className="card mt-8 space-y-6">
        {formError && <p className="rounded-2xl border-2 border-danger p-4 font-medium text-danger">{formError}</p>}
        <StationPicker id="u-from" label="From" value={from} onChange={setFrom} error={errors.from} />
        <StationPicker id="u-to" label="To" value={to} onChange={setTo} error={errors.to} />
        <Choice name="kind" legend="Journey type" value={journeyKind} onChange={setKind} options={[{ value: 'SINGLE', label: 'Single' }, { value: 'RETURN', label: 'Return' }]} />
        <Choice name="category" legend="Ticket category" value={category} onChange={setCategory} options={[{ value: 'ORDINARY', label: 'Ordinary' }, { value: 'EXPRESS', label: 'Express' }]} />
        <div>
          <label htmlFor="u-pax" className="mb-1 block text-base font-medium">Number of passengers</label>
          <select id="u-pax" className="field max-w-xs" value={passengers} onChange={(e) => setPassengers(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        {quote.isError && <p className="font-medium text-danger">{quote.error instanceof ApiError ? quote.error.message : 'We could not work out the fare.'}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating your booking' : 'Continue to payment'}</button>
      </form>

      {quote.data && <div className="mt-8"><QuotePanel quote={quote.data} noun="passenger" /></div>}
    </div>
  )
}
