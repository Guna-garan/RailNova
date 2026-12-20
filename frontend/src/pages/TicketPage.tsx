import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { QrCode } from '../components/QrCode'
import { StatusBadge } from '../components/StatusBadge'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { getTicket } from '../services/payments'
import { useT } from '../i18n/useT'
import { useAccessibility } from '../store/accessibility'
import { formatLongDate } from '../utils/format'
import { ticketSpeech } from '../voice/commands'
import { speak, speechOutputSupported, stopSpeaking } from '../voice/speech'
import { BERTHS, GENDERS } from '../utils/schemas'

const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

export function TicketPage() {
  const { bookingId = '' } = useParams()
  const [copied, setCopied] = useState('')
  const t = useT()
  const prefs = useAccessibility((s) => s.prefs)
  const q = useQuery({ queryKey: ['ticket', bookingId], queryFn: () => getTicket(bookingId), retry: false })
  const tk = q.data
  usePageTitle(tk ? `Ticket ${tk.ticketNumber}` : 'Your ticket')

  if (q.isPending) return <div role="status" aria-label="Loading your ticket" className="mx-auto max-w-3xl px-4 py-10"><div className="skeleton h-96" /></div>
  if (q.isError || !tk) {
    const missing = q.error instanceof ApiError && q.error.status === 404
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">{missing ? 'Your ticket is not ready yet' : 'We could not load your ticket'}</h1>
        <p className="mt-3 text-muted">{missing ? 'A ticket is issued once payment is confirmed.' : 'Please check your connection and try again.'}</p>
        <Link to={`/bookings/${bookingId}`} className="btn btn-primary mt-8">View booking</Link>
      </div>
    )
  }

  const b = tk.booking
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setCopied(`${what} copied.`) } catch { setCopied('Copying is not available here. Please select the text and copy it.') }
    announce(`${what} copied.`)
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t('ticket.title')}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={tk.validity === 'VALID' ? 'CONFIRMED' : 'CANCELLED'} label={tk.validityLabel} />
        <p className="text-lg">{t('ticket.validUntil')} {when(tk.validUntil)}</p>
      </div>
      {speechOutputSupported() && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn btn-secondary" onClick={() => speak(ticketSpeech(tk), prefs.language, prefs.speechRate)}>{t('ticket.readAloud')}</button>
          <button type="button" className="btn btn-secondary" onClick={stopSpeaking}>{t('ticket.stopReading')}</button>
        </div>
      )}
      <p className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted"><span className="font-semibold text-ink">Prototype ticket. </span>{b.modeLabel}</p>

      <section className="card mt-8" aria-labelledby="ticket-details">
        <h2 id="ticket-details" className="text-xl font-bold">{b.title}</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <div><dt className="text-sm text-muted">{t('ticket.number')}</dt><dd className="text-xl font-bold tracking-wide">{tk.ticketNumber}</dd></div>
          <div><dt className="text-sm text-muted">{t('ticket.reference')}</dt><dd className="text-xl font-bold tracking-wide">{b.reference}</dd></div>
          {b.bookingType === 'RESERVED' && <>
            <div><dt className="text-sm text-muted">Train</dt><dd>{b.trainName}, {b.trainNumber}</dd></div>
            <div><dt className="text-sm text-muted">Class</dt><dd>{b.className} ({b.classCode})</dd></div>
          </>}
          {b.bookingType === 'UNRESERVED' && <>
            <div><dt className="text-sm text-muted">Category</dt><dd>{b.category === 'EXPRESS' ? 'Express' : 'Ordinary'}, {b.journeyKind === 'RETURN' ? 'return' : 'single'}</dd></div>
            <div><dt className="text-sm text-muted">Passengers</dt><dd>{b.quantity}</dd></div>
          </>}
          {b.bookingType === 'PLATFORM' && <div><dt className="text-sm text-muted">Tickets</dt><dd>{b.quantity}</dd></div>}
          <div>
            <dt className="text-sm text-muted">{b.arrival ? 'From' : 'Station'}</dt>
            <dd>{b.departure.name}{b.departure.time ? `, departs ${b.departure.time}` : ''}</dd>
          </div>
          {b.arrival && <div><dt className="text-sm text-muted">To</dt><dd>{b.arrival.name}{b.arrival.time ? `, arrives ${b.arrival.time}` : ''}</dd></div>}
          <div><dt className="text-sm text-muted">Date</dt><dd>{formatLongDate(b.departure.date)}</dd></div>
          <div><dt className="text-sm text-muted">Valid from</dt><dd>{when(tk.validFrom)}</dd></div>
        </dl>

        {b.passengers.length > 0 && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold">Passengers and seats</h3>
            <ul className="mt-2 space-y-2">
              {b.passengers.map((p, i) => (
                <li key={i}>
                  {p.fullName}, age {p.age}, {GENDERS.find((g) => g.value === p.gender)?.label}. {p.seatNumber ? `Seat ${p.seatNumber}.` : ''} Berth preference: {BERTHS.find((x) => x.value === p.berthPreference)?.label}.
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card mt-8 text-center" aria-labelledby="qr-title">
        <h2 id="qr-title" className="text-xl font-bold">{t('ticket.showAtStation')}</h2>
        <div className="mt-4"><QrCode value={tk.qrPayload} label={tk.qrDescription} /></div>
        <p className="mx-auto mt-4 max-w-md text-muted">If you cannot show or scan the code, read out the two numbers below. Staff can check them without the code.</p>
        <p className="mt-4 text-2xl font-extrabold tracking-widest">{tk.ticketNumber}</p>
        <p className="text-lg tracking-widest">{b.reference}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-secondary" onClick={() => copy(tk.ticketNumber, 'Ticket number')}>Copy ticket number<span className="sr-only"> {tk.ticketNumber}</span></button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(b.reference, 'Booking reference')}>Copy booking reference<span className="sr-only"> {b.reference}</span></button>
        </div>
        {copied && <p role="status" className="mt-3 text-sm text-muted">{copied}</p>}
      </section>

      <Link to={`/bookings/${b.id}`} className="btn btn-secondary mt-8">View booking details</Link>
    </div>
  )
}
