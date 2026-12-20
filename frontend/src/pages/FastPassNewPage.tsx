import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { createPlan } from '../services/fastpass'
import { useAuth } from '../store/auth'
import type { BookSummary } from '../types/api'
import { formatLongDate } from '../utils/format'
import { BERTHS, GENDERS, validatePassengers, type PassengerForm } from '../utils/schemas'

export const FASTPASS_PROMISE = 'FastPass helps you prepare. You still confirm your password, review every detail and pay yourself. It does not skip queues, checks or railway rules.'

export function FastPassNewPage() {
  usePageTitle('Prepare FastPass')
  const [params] = useSearchParams()
  const summary = (useLocation().state as { summary?: BookSummary } | null)?.summary
  const navigate = useNavigate()
  const user = useAuth((s) => s.user)
  const schedule = params.get('schedule') ?? '', klass = params.get('class') ?? '', from = params.get('from') ?? '', to = params.get('to') ?? ''
  const [people, setPeople] = useState<PassengerForm[]>([{ fullName: user?.fullName ?? '', age: '', gender: '', berthPreference: 'NONE' }])
  const [ready, setReady] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!schedule || !klass || !from || !to) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">Choose a train first</h1>
        <p className="mt-3 text-muted">Start from the train search, then choose FastPass for the class you want.</p>
        <Link to="/trains" className="btn btn-primary mt-8">Search for trains</Link>
      </div>
    )
  }

  const update = (i: number, f: keyof PassengerForm, v: string) => setPeople((l) => l.map((p, n) => (n === i ? { ...p, [f]: v } : p)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = validatePassengers(people)
    setErrors(found)
    const keys = Object.keys(found)
    if (keys.length) {
      const [i, field] = keys[0].split('-')
      document.getElementById(`p${i}-${field}`)?.focus()
      announce(`Please fix ${keys.length} ${keys.length === 1 ? 'detail' : 'details'} before saving.`, 'assertive')
      return
    }
    setBusy(true); setFormError('')
    try {
      const plan = await createPlan({ scheduleId: schedule, travelClass: klass, from, to, paymentReady: ready,
        passengers: people.map((p) => ({ fullName: p.fullName.trim(), age: Number(p.age), gender: p.gender, berthPreference: p.berthPreference })) })
      announce('Your FastPass plan has been saved.')
      navigate(`/fastpass/${plan.id}`)
    } catch (err) {
      const m = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'
      setFormError(m); announce(m, 'assertive')
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Prepare FastPass</h1>
      <p className="mt-2 text-lg text-muted">Save your passengers now, so you are ready the moment Tatkal booking opens.</p>
      <p className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">{FASTPASS_PROMISE}</p>
      {summary && (
        <section className="card mt-6" aria-label="Your journey">
          <h2 className="text-xl font-bold">{summary.trainName}</h2>
          <p className="text-muted">Train {summary.number}, {summary.className}, {formatLongDate(summary.date)}</p>
          <p className="mt-2">{summary.depTime} {summary.depName} to {summary.arrTime} {summary.arrName}</p>
        </section>
      )}
      {formError && <p className="mt-6 rounded-2xl border-2 border-danger p-4 font-medium text-danger">{formError}</p>}

      <form onSubmit={submit} noValidate className="mt-6 space-y-6">
        {people.map((p, i) => (
          <fieldset key={i} className="card space-y-5">
            <legend className="px-2 text-lg font-bold">Passenger {i + 1}</legend>
            <TextField id={`p${i}-fullName`} name={`p${i}-fullName`} label="Full name" value={p.fullName} onChange={(e) => update(i, 'fullName', e.target.value)} error={errors[`${i}-fullName`]} />
            <TextField id={`p${i}-age`} name={`p${i}-age`} label="Age" inputMode="numeric" value={p.age} onChange={(e) => update(i, 'age', e.target.value)} error={errors[`${i}-age`]} />
            <div>
              <label htmlFor={`p${i}-gender`} className="mb-1 block text-base font-medium">Gender</label>
              <select id={`p${i}-gender`} className="field" value={p.gender} onChange={(e) => update(i, 'gender', e.target.value)} aria-invalid={errors[`${i}-gender`] ? true : undefined}>
                <option value="">Choose gender</option>{GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
              {errors[`${i}-gender`] && <p className="mt-2 text-sm font-medium text-danger"><span className="sr-only">Error: </span>{errors[`${i}-gender`]}</p>}
            </div>
            <div>
              <label htmlFor={`p${i}-berth`} className="mb-1 block text-base font-medium">Berth preference</label>
              <select id={`p${i}-berth`} className="field" value={p.berthPreference} onChange={(e) => update(i, 'berthPreference', e.target.value)}>
                {BERTHS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </div>
            {people.length > 1 && <button type="button" className="btn btn-secondary" onClick={() => setPeople((l) => l.filter((_, n) => n !== i))}>Remove passenger {i + 1}</button>}
          </fieldset>
        ))}
        {people.length < 4 && (
          <button type="button" className="btn btn-secondary" onClick={() => setPeople((l) => [...l, { fullName: '', age: '', gender: '', berthPreference: 'NONE' }])}>Add another passenger</button>
        )}
        <div className="card flex items-start gap-4">
          <input id="pay-ready" type="checkbox" className="mt-1 h-6 w-6 accent-[var(--c-brand)]" checked={ready} onChange={(e) => setReady(e.target.checked)} aria-describedby="pay-ready-help" />
          <div>
            <label htmlFor="pay-ready" className="block text-base font-medium">My payment method is ready</label>
            <p id="pay-ready-help" className="text-sm text-muted">Tick this to remind yourself. Payments use a sandbox, so no real money is needed.</p>
          </div>
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving' : 'Save my FastPass plan'}</button>
      </form>
    </div>
  )
}
