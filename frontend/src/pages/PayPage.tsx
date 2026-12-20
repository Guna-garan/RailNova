import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { FareTable } from '../components/FareTable'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { createPayment, latestPayment, sandboxComplete, verifyPayment } from '../services/payments'
import { getBooking } from '../services/reservations'
import type { Payment } from '../types/api'
import { formatInr } from '../utils/format'
import { newKey } from '../utils/idempotency'

const msg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

export function PayPage() {
  usePageTitle('Pay for your booking')
  const { bookingId = '' } = useParams()
  const client = useQueryClient()
  const key = useRef(newKey())

  const booking = useQuery({ queryKey: ['booking', bookingId], queryFn: () => getBooking(bookingId), retry: false })
  const payment = useQuery({
    queryKey: ['payment', bookingId],
    queryFn: async (): Promise<Payment | null> => {
      try { return await latestPayment(bookingId) } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e }
    },
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === 'PENDING' ? 5000 : false),
  })

  const refresh = (p?: Payment) => {
    if (p) client.setQueryData(['payment', bookingId], p)
    void client.invalidateQueries({ queryKey: ['booking', bookingId] })
    void client.invalidateQueries({ queryKey: ['bookings'] })
  }
  const start = useMutation({
    mutationFn: () => createPayment(bookingId, key.current),
    onSuccess: (p) => { refresh(p); announce(`Payment of ${formatInr(p.amount)} started. ${p.message}`) },
    onError: (e) => announce(msg(e), 'assertive'),
  })
  const complete = useMutation({
    mutationFn: (outcome: 'SUCCESS' | 'FAILURE' | 'NO_CALLBACK') => sandboxComplete(payment.data!.id, outcome),
    onSuccess: (p) => {
      refresh(p)
      if (p.status === 'FAILED') key.current = newKey()
      announce(p.message || 'The sandbox gateway has been told what happened.')
    },
    onError: (e) => announce(msg(e), 'assertive'),
  })
  const check = useMutation({
    mutationFn: () => verifyPayment(payment.data!.id),
    onSuccess: (p) => { refresh(p); announce(p.message || 'Your payment is still being checked.') },
    onError: (e) => announce(msg(e), 'assertive'),
  })

  const b = booking.data
  const p = payment.data
  if (booking.isPending) return <div role="status" aria-label="Loading" className="mx-auto max-w-3xl px-4 py-10"><div className="skeleton h-96" /></div>
  if (booking.isError || !b) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">We could not find that booking</h1>
        <Link to="/dashboard" className="btn btn-primary mt-8">Go to my dashboard</Link>
      </div>
    )
  }

  const confirmed = b.status === 'CONFIRMED'
  const payable = b.status === 'PAYMENT_PENDING'
  const open = p?.status === 'PENDING' || p?.status === 'TIMED_OUT'
  const title = confirmed ? 'Payment received' : 'Pay for your booking'
  const error = (start.error ?? complete.error ?? check.error) as unknown

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-lg text-muted">{b.title}, booking {b.reference}</p>

      <p className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">
        <span className="font-semibold text-ink">Sandbox payment. </span>No real money is used and no card details are needed. This is a safe way to try the full payment steps.
      </p>

      <section className="card mt-6" aria-labelledby="amount-title">
        <h2 id="amount-title" className="text-xl font-bold">Amount to pay: {formatInr(b.fare.total)}</h2>
        <div className="mt-4"><FareTable fare={b.fare} passengers={b.fare.passengers} noun={b.bookingType === 'PLATFORM' ? 'ticket' : 'passenger'} /></div>
      </section>

      {error ? <p role="alert" className="mt-6 rounded-2xl border-2 border-danger p-4 font-medium text-danger">{msg(error)}</p> : null}

      {confirmed && (
        <section className="card mt-6 border-2 border-ok" aria-labelledby="done-title">
          <h2 id="done-title" className="text-xl font-bold text-ok">Your booking is confirmed</h2>
          <p className="mt-1 text-muted">Your payment was received and your ticket is ready.</p>
          <Link to={`/tickets/${b.id}`} className="btn btn-primary mt-4">View your ticket</Link>
        </section>
      )}

      {!confirmed && p && (
        <section className="card mt-6" aria-labelledby="status-title">
          <h2 id="status-title" className="text-xl font-bold">Payment status: {p.statusLabel}</h2>
          <p className="mt-2 text-lg" role="status">{p.message}</p>
          {p.status === 'REFUNDED' && <p className="mt-2 text-muted">The booking could not be completed, so your payment has been returned in full.</p>}
        </section>
      )}

      {payable && !open && (
        <button type="button" className="btn btn-primary mt-6 w-full" disabled={start.isPending} onClick={() => start.mutate()}>
          {p?.status === 'FAILED' ? `Try paying ${formatInr(b.fare.total)} again` : `Pay ${formatInr(b.fare.total)}`}
        </button>
      )}

      {payable && open && p && (
        <section className="card mt-6 space-y-4" aria-labelledby="gateway-title">
          <h2 id="gateway-title" className="text-xl font-bold">Sandbox gateway</h2>
          <p className="text-muted">In real life the payment company would tell us the result. Here, you choose what it reports.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" disabled={complete.isPending} onClick={() => complete.mutate('SUCCESS')}>Complete the payment</button>
            <button type="button" className="btn btn-secondary" disabled={complete.isPending} onClick={() => complete.mutate('FAILURE')}>Make the payment fail</button>
            <button type="button" className="btn btn-secondary" disabled={complete.isPending} onClick={() => complete.mutate('NO_CALLBACK')}>Pay, but lose the confirmation</button>
          </div>
          <button type="button" className="btn btn-secondary" disabled={check.isPending} onClick={() => check.mutate()}>Check payment status</button>
        </section>
      )}

      {!payable && !confirmed && !p && <p className="mt-6 text-lg text-muted">This booking is {b.statusLabel.toLowerCase()} and can no longer be paid.</p>}

      <Link to={`/bookings/${b.id}`} className="btn btn-secondary mt-8">View booking</Link>
    </div>
  )
}
