import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { FareTable } from '../components/FareTable'
import { StatusBadge } from '../components/StatusBadge'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { cancelBooking, getBooking } from '../services/reservations'
import { formatInr, formatLongDate } from '../utils/format'
import { BERTHS, GENDERS } from '../utils/schemas'

const clockTime = (iso: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

export function BookingDetailPage() {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState('')
  const q = useQuery({
    queryKey: ['booking', id],
    queryFn: () => getBooking(id),
    retry: false,
    refetchInterval: (query) => (['PAYMENT_PENDING', 'REFUND_PENDING'].includes(query.state.data?.status ?? '') ? 15000 : false),
  })
  const cancel = useMutation({
    mutationFn: () => cancelBooking(id),
    onSuccess: (b) => {
      client.setQueryData(['booking', id], b)
      void client.invalidateQueries({ queryKey: ['bookings'] })
      setConfirming(false)
      announce(b.status === 'REFUNDED' ? 'Your booking has been cancelled and your refund issued.' : 'Your booking has been cancelled.')
    },
    onError: (e) => announce(e instanceof ApiError ? e.message : 'We could not cancel this booking.', 'assertive'),
  })
  const b = q.data
  usePageTitle(b ? `Booking ${b.reference}` : 'Booking')

  if (q.isPending) return <div role="status" aria-label="Loading your booking" className="mx-auto max-w-3xl px-4 py-10"><div className="skeleton h-96" /></div>
  if (q.isError || !b) {
    const missing = q.error instanceof ApiError && q.error.status === 404
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">{missing ? 'We could not find that booking' : 'We could not load this booking'}</h1>
        <p className="mt-3 text-muted">{missing ? 'Check the link, or open the booking from your dashboard.' : 'Please check your connection and try again.'}</p>
        <Link to="/dashboard" className="btn btn-primary mt-8">Go to my dashboard</Link>
      </div>
    )
  }

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(b!.reference)
      setCopied('Booking reference copied.')
    } catch { setCopied('Copying is not available here. Please select the reference and copy it.') }
    announce('Booking reference copied.')
  }

  const reserved = b.bookingType === 'RESERVED'
  const notice: Record<string, string> = {
    PAYMENT_PENDING: b.paymentDeadline ? `Your booking is held until ${clockTime(b.paymentDeadline)}. Pay before then to confirm it.` : 'Pay to confirm your booking.',
    FAILED: 'This booking was not completed because the time to pay ran out. No payment was taken.',
    CANCELLED: 'This booking was cancelled.',
    CONFIRMED: 'Your booking is confirmed.',
    REFUND_PENDING: 'Your refund is being processed.',
    REFUNDED: 'Your payment has been refunded.',
  }
  const canCancelUnpaid = b.status === 'PAYMENT_PENDING'
  const canCancelPaid = b.status === 'CONFIRMED' && b.refundIfCancelled != null

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Booking {b.reference}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={b.status} label={b.statusLabel} />
        <button type="button" className="btn btn-secondary" onClick={copyReference}>Copy booking reference<span className="sr-only"> {b.reference}</span></button>
      </div>
      {copied && <p role="status" className="mt-2 text-sm text-muted">{copied}</p>}
      {notice[b.status] && <p className="mt-4 text-lg">{notice[b.status]}</p>}
      <p className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted"><span className="font-semibold text-ink">Prototype booking. </span>{b.modeLabel}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        {b.status === 'PAYMENT_PENDING' && <Link to={`/pay/${b.id}`} className="btn btn-primary">Pay {formatInr(b.fare.total)}</Link>}
        {b.status === 'CONFIRMED' && <Link to={`/tickets/${b.id}`} className="btn btn-primary">View your ticket</Link>}
      </div>

      <section className="card mt-8" aria-labelledby="journey-title">
        <h2 id="journey-title" className="text-xl font-bold">{b.title}</h2>
        {reserved && <p className="text-muted">Train {b.trainNumber}, {b.className} ({b.classCode})</p>}
        {b.bookingType === 'UNRESERVED' && <p className="text-muted">{b.category === 'EXPRESS' ? 'Express' : 'Ordinary'}, {b.journeyKind === 'RETURN' ? 'return' : 'single'}, {b.quantity} {b.quantity === 1 ? 'passenger' : 'passengers'}</p>}
        {b.bookingType === 'PLATFORM' && <p className="text-muted">{b.quantity} {b.quantity === 1 ? 'ticket' : 'tickets'}</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="text-sm text-muted">{b.arrival ? 'Departs' : 'Station'}</p>{b.departure.time && <p className="text-2xl font-extrabold">{b.departure.time}</p>}<p>{b.departure.name}</p><p className="text-sm text-muted">{formatLongDate(b.departure.date)}</p></div>
          {b.arrival && <div><p className="text-sm text-muted">Arrives</p>{b.arrival.time && <p className="text-2xl font-extrabold">{b.arrival.time}</p>}<p>{b.arrival.name}</p><p className="text-sm text-muted">{formatLongDate(b.arrival.date)}</p></div>}
        </div>
      </section>

      {b.passengers.length > 0 && (
        <section className="mt-8" aria-labelledby="pax-title">
          <h2 id="pax-title" className="text-xl font-bold">Passengers</h2>
          <div className="mt-3 overflow-x-auto rounded-3xl border border-line">
            <table className="w-full min-w-[480px] border-collapse text-left">
              <caption className="sr-only">Passengers on booking {b.reference}</caption>
              <thead className="bg-raised"><tr>
                <th scope="col" className="px-4 py-3">Name</th><th scope="col" className="px-4 py-3">Age</th>
                <th scope="col" className="px-4 py-3">Berth preference</th><th scope="col" className="px-4 py-3">Seat</th>
              </tr></thead>
              <tbody>
                {b.passengers.map((p, i) => (
                  <tr key={i} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 font-medium">{p.fullName} <span className="font-normal text-muted">({GENDERS.find((g) => g.value === p.gender)?.label})</span></th>
                    <td className="px-4 py-3">{p.age}</td>
                    <td className="px-4 py-3">{BERTHS.find((x) => x.value === p.berthPreference)?.label}</td>
                    <td className="px-4 py-3">{p.seatNumber ? `Seat ${p.seatNumber}` : 'Not allocated yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card mt-8"><FareTable fare={b.fare} passengers={b.fare.passengers} noun={b.bookingType === 'PLATFORM' ? 'ticket' : 'passenger'} /></section>

      {(canCancelUnpaid || canCancelPaid) && (
        <section className="mt-8" aria-labelledby="cancel-title">
          <h2 id="cancel-title" className="text-xl font-bold">Cancel this booking</h2>
          {canCancelPaid && <p className="mt-2 text-muted">If you cancel, you will be refunded {formatInr(b.refundIfCancelled!)}. A cancellation charge of 10 percent applies under the prototype rules.</p>}
          {!confirming ? (
            <button type="button" className="btn btn-secondary mt-3" onClick={() => setConfirming(true)}>Cancel this booking</button>
          ) : (
            <div className="card mt-3 border-2 border-danger" role="group" aria-labelledby="confirm-cancel">
              <p id="confirm-cancel" className="text-lg font-semibold">
                {canCancelPaid ? `Cancel this booking? Your seats will be released and ${formatInr(b.refundIfCancelled!)} refunded.` : 'Cancel this booking? Your held seats will be released.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className="btn btn-primary" onClick={() => cancel.mutate()} disabled={cancel.isPending}>Yes, cancel booking</button>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>Keep booking</button>
              </div>
            </div>
          )}
          {cancel.isError && <p className="mt-3 font-medium text-danger">{cancel.error instanceof ApiError ? cancel.error.message : 'We could not cancel this booking.'}</p>}
        </section>
      )}

      <Link to="/dashboard" className="btn btn-secondary mt-10">Back to my dashboard</Link>
    </div>
  )
}
