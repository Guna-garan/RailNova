import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { FareTable } from '../components/FareTable'
import { HoldTimer } from '../components/HoldTimer'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { getPlan } from '../services/fastpass'
import { createBooking, createHold, releaseHold } from '../services/reservations'
import { useAuth } from '../store/auth'
import type { BookSummary, Hold } from '../types/api'
import { formatLongDate } from '../utils/format'
import { newKey } from '../utils/idempotency'
import { BERTHS, GENDERS, validatePassengers, type PassengerForm } from '../utils/schemas'

const STEPS = ['Passengers', 'Passenger details', 'Review and confirm']
const clockTime = (iso: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

export function BookPage() {
  usePageTitle('Book your seats')
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuth((s) => s.user)
  const schedule = params.get('schedule') ?? ''
  const travelClass = params.get('class') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const summary = (location.state as { summary?: BookSummary } | null)?.summary
  const reverifyToken = (location.state as { reverifyToken?: string } | null)?.reverifyToken
  const tatkal = params.get('quota') === 'TATKAL'
  const planId = params.get('plan')
  const plan = useQuery({ queryKey: ['fastpass', planId], queryFn: () => getPlan(planId!), enabled: Boolean(planId), retry: false })

  const [step, setStep] = useState(1)
  const [seatCount, setSeatCount] = useState(1)
  const [hold, setHold] = useState<Hold | null>(null)
  const [people, setPeople] = useState<PassengerForm[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)
  const holdKey = useRef({ key: newKey(), count: 1 })
  const bookKey = useRef(newKey())
  const heading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  // Moving to a new step moves focus to its heading, so screen reader users hear where they are.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    heading.current?.focus()
  }, [step])

  const onExpired = useCallback(() => setExpired(true), [])
  useEffect(() => { if (plan.data) setSeatCount(plan.data.passengers.length) }, [plan.data])

  if (!schedule || !travelClass || !from || !to) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">Choose a train first</h1>
        <p className="mt-3 text-muted">Start from the train search, then choose the class you want to book.</p>
        <Link to="/trains" className="btn btn-primary mt-8">Search for trains</Link>
      </div>
    )
  }

  async function holdSeats(e: FormEvent) {
    e.preventDefault()
    setFormError(''); setBusy(true)
    if (holdKey.current.count !== seatCount) holdKey.current = { key: newKey(), count: seatCount }
    try {
      const h = await createHold({ scheduleId: schedule, travelClass, seatCount, from, to, ...(tatkal ? { quota: 'TATKAL' as const, reverifyToken } : {}) }, holdKey.current.key)
      setHold(h)
      setPeople(Array.from({ length: h.seatCount }, (_, i) => {
        const saved = plan.data?.passengers[i]
        return saved ? { fullName: saved.fullName, age: String(saved.age), gender: saved.gender, berthPreference: saved.berthPreference }
          : { fullName: i === 0 ? user?.fullName ?? '' : '', age: '', gender: '', berthPreference: 'NONE' }
      }))
      setStep(2)
      announce(`${h.seatCount} ${h.seatCount === 1 ? 'seat is' : 'seats are'} held until ${clockTime(h.expiresAt)}. Step 2 of 3, passenger details.`)
    } catch (err) {
      setFormError(message(err)); announce(message(err), 'assertive')
    } finally { setBusy(false) }
  }

  function update(i: number, field: keyof PassengerForm, value: string) {
    setPeople((list) => list.map((p, n) => (n === i ? { ...p, [field]: value } : p)))
  }

  function goToReview(e: FormEvent) {
    e.preventDefault()
    const found = validatePassengers(people)
    setErrors(found)
    const keys = Object.keys(found)
    if (keys.length) {
      const first = keys[0].split('-')
      document.getElementById(`p${first[0]}-${first[1]}`)?.focus()
      announce(`Please fix ${keys.length} ${keys.length === 1 ? 'detail' : 'details'} before continuing.`, 'assertive')
      return
    }
    setStep(3)
    announce('Step 3 of 3, review and confirm your booking.')
  }

  async function confirm() {
    if (!hold) return
    setFormError(''); setBusy(true)
    try {
      const b = await createBooking(hold.id, people.map((p) => ({ fullName: p.fullName.trim(), age: Number(p.age), gender: p.gender, berthPreference: p.berthPreference })), bookKey.current)
      announce(`Your booking ${b.reference} has been created and is awaiting payment.`)
      navigate(`/bookings/${b.id}`, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'HOLD_EXPIRED') setExpired(true)
      setFormError(message(err)); announce(message(err), 'assertive')
    } finally { setBusy(false) }
  }

  async function release() {
    if (hold) { try { await releaseHold(hold.id) } catch { /* the hold will simply expire */ } }
    announce('Your held seats have been released.')
    navigate('/trains')
  }

  const trip = hold
    ? { name: hold.trainName, number: hold.trainNumber, dep: `${hold.departure.time ?? ''} ${hold.departure.name}`, arr: `${hold.arrival.time ?? ''} ${hold.arrival.name}`, cls: hold.className, date: hold.departure.date }
    : summary ? { name: summary.trainName, number: summary.number, dep: `${summary.depTime} ${summary.depName}`, arr: `${summary.arrTime} ${summary.arrName}`, cls: summary.className, date: summary.date } : null

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Book your seats</h1>

      {trip && (
        <section className="card mt-6" aria-label="Your journey">
          <h2 className="text-xl font-bold">{trip.name}</h2>
          <p className="text-muted">Train {trip.number}, {trip.cls}, {formatLongDate(trip.date)}</p>
          <p className="mt-2">{trip.dep.trim()} to {trip.arr.trim()}</p>
        </section>
      )}

      <ol aria-label="Booking steps" className="mt-6 flex flex-wrap gap-2">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? 'step' : undefined}
              className={`chip ${step === i + 1 ? 'border-brand text-brand' : ''}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {hold && step > 1 && !expired && (
        <div className="mt-4"><HoldTimer expiresAt={hold.expiresAt} onExpired={onExpired} /></div>
      )}

      {expired && (
        <div className="card mt-6 border-2 border-danger">
          <p className="text-lg font-semibold">Your seats are no longer held.</p>
          <p className="mt-1 text-muted">Seats are held for 10 minutes. Please search again to choose seats.</p>
          <Link to="/trains" className="btn btn-primary mt-4">Search again</Link>
        </div>
      )}

      {formError && !expired && (
        <p className="mt-6 rounded-2xl border-2 border-danger p-4 font-medium text-danger">{formError}{tatkal && planId && <> <Link to={`/fastpass/${planId}`} className="underline">Back to your FastPass plan</Link></>}</p>
      )}

      {step === 1 && (
        <form onSubmit={holdSeats} className="card mt-6 space-y-5">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">How many passengers are travelling?</h2>
          <div>
            <label htmlFor="seat-count" className="mb-1 block text-base font-medium">Number of passengers</label>
            <select id="seat-count" className="field max-w-xs" value={seatCount} disabled={Boolean(plan.data)} onChange={(e) => setSeatCount(Number(e.target.value))}>
              {(tatkal ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {plan.data && <p className="mt-2 text-sm text-muted">This comes from your FastPass plan.</p>}
          </div>
          {tatkal && <p className="rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted"><span className="font-semibold text-ink">Tatkal booking. </span>A Tatkal charge applies and is shown in your fare. Tatkal is limited to 4 passengers.</p>}
          <p className="text-muted">We hold your seats for 10 minutes while you enter details. You can book up to 6 passengers at a time.</p>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Holding your seats' : 'Hold my seats'}</button>
        </form>
      )}

      {hold && step === 2 && !expired && (
        <form onSubmit={goToReview} noValidate className="mt-6 space-y-6">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Passenger details</h2>
          {people.map((p, i) => (
            <fieldset key={i} className="card space-y-5">
              <legend className="px-2 text-lg font-bold">Passenger {i + 1}</legend>
              <TextField id={`p${i}-fullName`} name={`p${i}-fullName`} label="Full name" autoComplete="off" value={p.fullName}
                         onChange={(e) => update(i, 'fullName', e.target.value)} error={errors[`${i}-fullName`]} />
              <TextField id={`p${i}-age`} name={`p${i}-age`} label="Age" inputMode="numeric" autoComplete="off" value={p.age}
                         onChange={(e) => update(i, 'age', e.target.value)} error={errors[`${i}-age`]} />
              <div>
                <label htmlFor={`p${i}-gender`} className="mb-1 block text-base font-medium">Gender</label>
                <select id={`p${i}-gender`} className="field" value={p.gender} aria-invalid={errors[`${i}-gender`] ? true : undefined}
                        aria-describedby={errors[`${i}-gender`] ? `p${i}-gender-error` : undefined} onChange={(e) => update(i, 'gender', e.target.value)}>
                  <option value="">Choose gender</option>
                  {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
                {errors[`${i}-gender`] && <p id={`p${i}-gender-error`} className="mt-2 text-sm font-medium text-danger"><span className="sr-only">Error: </span>{errors[`${i}-gender`]}</p>}
              </div>
              <div>
                <label htmlFor={`p${i}-berthPreference`} className="mb-1 block text-base font-medium">Berth preference</label>
                <select id={`p${i}-berthPreference`} className="field" value={p.berthPreference} onChange={(e) => update(i, 'berthPreference', e.target.value)}>
                  {BERTHS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn btn-primary">Review fare</button>
            <button type="button" className="btn btn-secondary" onClick={release}>Cancel and release seats</button>
          </div>
        </form>
      )}

      {hold && step === 3 && !expired && (
        <section className="mt-6 space-y-6">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Review and confirm</h2>
          <div className="card">
            <h3 className="text-lg font-semibold">Passengers</h3>
            <ul className="mt-3 space-y-2">
              {people.map((p, i) => (
                <li key={i}>{p.fullName}, age {p.age}, {GENDERS.find((g) => g.value === p.gender)?.label}, berth: {BERTHS.find((b) => b.value === p.berthPreference)?.label}</li>
              ))}
            </ul>
          </div>
          <div className="card"><FareTable fare={hold.fare} passengers={hold.seatCount} /></div>
          <p className="rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">
            <span className="font-semibold text-ink">Prototype booking. </span>
            Fares are estimates from sample fare rules, and this is not an official railway ticket. Seat numbers are given only once payment is confirmed.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>{busy ? 'Creating your booking' : 'Confirm booking'}</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setStep(2) }} disabled={busy}>Edit passenger details</button>
            <button type="button" className="btn btn-secondary" onClick={release} disabled={busy}>Cancel and release seats</button>
          </div>
        </section>
      )}
    </div>
  )
}
