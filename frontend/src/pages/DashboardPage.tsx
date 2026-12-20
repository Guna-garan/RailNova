import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { AccessibilitySettings } from '../components/AccessibilitySettings'
import { Reveal } from '../components/Reveal'
import { StatusBadge } from '../components/StatusBadge'
import { TextField } from '../components/TextField'
import { ArrowRightIcon, BoltIcon, RouteIcon, TicketIcon, TrainIcon } from '../components/Icons'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { resendVerification } from '../services/account'
import { listPlans } from '../services/fastpass'
import { listBookings } from '../services/reservations'
import { useAuth } from '../store/auth'
import { formatInr, formatShortDate } from '../utils/format'
import { profileSchema, type ProfileForm } from '../utils/schemas'

export function DashboardPage() {
  usePageTitle('My dashboard')
  const { user, updateProfile } = useAuth()
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [verifyNote, setVerifyNote] = useState('')
  const bookings = useQuery({ queryKey: ['bookings'], queryFn: listBookings, retry: false })
  const plans = useQuery({ queryKey: ['fastpass-list'], queryFn: listPlans, retry: false })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName ?? '', phone: user?.phone ?? '' },
  })

  const items = bookings.data?.items ?? []
  const awaiting = items.filter((b) => b.status === 'PAYMENT_PENDING').length
  const confirmed = items.filter((b) => b.status === 'CONFIRMED').length
  const plansReady = plans.data?.length ?? 0

  async function onSubmit(values: ProfileForm) {
    setMessage(''); setFormError('')
    try {
      await updateProfile(values.fullName, values.phone)
      setMessage('Your details have been saved.')
      announce('Your details have been saved.')
    } catch (e) {
      const m = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'
      setFormError(m)
      announce(m, 'assertive')
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow"><RouteIcon /> Your travel hub</p>
          <h1 className="mt-3 display-2">Welcome, {user?.fullName.split(' ')[0]}</h1>
          <p className="mt-2 text-muted">Everything you have booked or prepared, in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/trains" className="btn btn-primary sheen">Book a journey <ArrowRightIcon /></Link>
          <Link to="/track" className="btn btn-secondary"><TrainIcon /> Live board</Link>
        </div>
      </header>

      <Reveal className="mt-8">
        <dl className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Bookings', value: items.length, icon: TicketIcon },
            { label: 'Confirmed', value: confirmed, icon: TrainIcon },
            { label: 'Payments pending', value: awaiting, icon: BoltIcon },
            { label: 'FastPass plans', value: plansReady, icon: RouteIcon },
          ].map((s) => (
            <div key={s.label} className="bg-surface p-5">
              <dt className="flex items-center gap-2 text-sm text-muted">
                <span className="text-brand"><s.icon /></span>
                {s.label}
              </dt>
              <dd className="stat-num mt-3">{s.value}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      {user && !user.emailVerified && (
        <Reveal as="section" className="card mt-6 border-2 border-warn" aria-labelledby="verify-title">
          <h2 id="verify-title" className="text-xl font-bold">Please confirm your email address</h2>
          <p className="mt-1 text-muted">We sent a link to {user.email}. Confirming helps us reach you about your bookings.</p>
          <button type="button" className="btn btn-secondary mt-4" onClick={async () => {
            try { await resendVerification(); setVerifyNote('We have sent a new link. It expires in 24 hours.'); announce('We have sent a new confirmation link.') }
            catch (e) { const m = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'; setVerifyNote(m); announce(m, 'assertive') }
          }}>Send the link again</button>
          {verifyNote && <p role="status" className="mt-3 text-sm">{verifyNote}</p>}
        </Reveal>
      )}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="journeys-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="journeys-title" className="font-display text-2xl font-extrabold">Your bookings</h2>
            <Link to="/trains" className="text-sm font-semibold text-brand hover:underline">Find a train</Link>
          </div>

          {bookings.isPending && <div className="skeleton mt-4 h-28" role="status" aria-label="Loading your bookings" />}
          {bookings.isError && <p className="card mt-4 text-muted">We could not load your bookings. Please refresh the page to try again.</p>}

          {bookings.data && items.length === 0 && (
            <div className="card mt-4">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><TicketIcon /></span>
              <p className="mt-4 text-muted">You have no bookings yet. Tickets you book will appear here, with their status.</p>
              <Link to="/trains" className="btn btn-primary mt-4">Search for trains</Link>
            </div>
          )}

          {items.length > 0 && (
            <ul className="mt-4 space-y-4">
              {items.map((b) => (
                <li key={b.id} className="card card-hover">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold leading-tight">{b.title}, {b.toName ? `${b.fromName} to ${b.toName}` : b.fromName}</h3>
                      <p className="mt-1 text-muted">{formatShortDate(b.journeyDate)}{b.departureTime ? `, departs ${b.departureTime}` : ''}. {b.passengers} {b.passengers === 1 ? 'passenger' : 'passengers'}, {formatInr(b.total)}.</p>
                      <p className="mt-1 text-sm text-muted">Reference <span className="tnum text-ink">{b.reference}</span></p>
                    </div>
                    <StatusBadge status={b.status} label={b.statusLabel} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to={`/bookings/${b.id}`} className="btn btn-secondary">View booking<span className="sr-only"> {b.reference}</span></Link>
                    {b.status === 'CONFIRMED' && (
                      <Link to={`/tickets/${b.id}`} className="btn btn-ghost">View ticket</Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section aria-labelledby="fp-title">
            <h2 id="fp-title" className="font-display text-2xl font-extrabold">FastPass plans</h2>
            <div className="card mt-4">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><BoltIcon /></span>
              {plans.data && plans.data.length > 0
                ? <p className="mt-4">You have {plans.data.length} FastPass {plans.data.length === 1 ? 'plan' : 'plans'} ready.</p>
                : <p className="mt-4 text-muted">Prepare your passengers before Tatkal booking opens.</p>}
              <Link to="/fastpass" className="btn btn-secondary mt-4 w-full justify-between">Open FastPass <ArrowRightIcon /></Link>
            </div>
          </section>

          <section aria-labelledby="settings-title">
            <h2 id="settings-title" className="font-display text-2xl font-extrabold">Accessibility</h2>
            <div className="mt-4"><AccessibilitySettings /></div>
          </section>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="account-title">
        <h2 id="account-title" className="font-display text-2xl font-extrabold">Your details</h2>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="card mt-4 grid gap-6 md:grid-cols-2">
          {formError && <p role="alert" className="rounded-lg border-2 border-danger p-4 font-medium text-danger md:col-span-2">{formError}</p>}
          {message && <p role="status" className="rounded-lg border-2 border-ok p-4 font-medium text-ok md:col-span-2">{message}</p>}
          <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
          <p className="self-end text-muted"><span className="font-medium text-ink">Email address:</span> {user?.email}</p>
          <TextField label="Phone number (optional)" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
          <div className="flex items-end">
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving' : 'Save details'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
