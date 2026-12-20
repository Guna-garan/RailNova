import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { BookingTabs } from '../components/BookingTabs'
import { QuotePanel } from '../components/QuotePanel'
import { StationPicker } from '../components/StationPicker'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { createPlatform, quotePlatform } from '../services/ticketing'
import type { Station } from '../types/api'
import { newKey } from '../utils/idempotency'

export function PlatformPage() {
  usePageTitle('Platform tickets')
  const navigate = useNavigate()
  const [station, setStation] = useState<Station | null>(null)
  const [tickets, setTickets] = useState(1)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const attempt = useRef({ sig: '', key: newKey() })

  const body = station ? { station: station.code, tickets } : null
  const quote = useQuery({ queryKey: ['platform-quote', body], queryFn: () => quotePlatform(body!), enabled: Boolean(body), retry: false })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!body) {
      setError('Choose a station from the list.')
      document.getElementById('p-station')?.focus()
      announce('Please choose a station before continuing.', 'assertive')
      return
    }
    setError('')
    const sig = JSON.stringify(body)
    if (attempt.current.sig !== sig) attempt.current = { sig, key: newKey() }
    setBusy(true); setFormError('')
    try {
      const b = await createPlatform(body, attempt.current.key)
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
      <h1 className="text-3xl font-extrabold sm:text-4xl">Platform tickets</h1>
      <p className="mt-2 text-lg text-muted">For seeing someone off or meeting them. A platform ticket lets you enter one station; it is not for travel.</p>

      <form onSubmit={submit} noValidate className="card mt-8 space-y-6">
        {formError && <p className="rounded-2xl border-2 border-danger p-4 font-medium text-danger">{formError}</p>}
        <StationPicker id="p-station" label="Station" value={station} onChange={setStation} error={error} />
        <div>
          <label htmlFor="p-count" className="mb-1 block text-base font-medium">Number of tickets</label>
          <select id="p-count" className="field max-w-xs" value={tickets} onChange={(e) => setTickets(Number(e.target.value))}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <p className="mt-2 text-sm text-muted">You can buy up to 4 platform tickets at a time.</p>
        </div>
        {quote.isError && <p className="font-medium text-danger">{quote.error instanceof ApiError ? quote.error.message : 'We could not work out the fare.'}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating your booking' : 'Continue to payment'}</button>
      </form>

      {quote.data && <div className="mt-8"><QuotePanel quote={quote.data} noun="ticket" /></div>}
    </div>
  )
}
