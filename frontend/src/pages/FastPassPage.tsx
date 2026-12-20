import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { announce } from '../components/Announcer'
import { Countdown } from '../components/Countdown'
import { FareTable } from '../components/FareTable'
import { TextField } from '../components/TextField'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import { deletePlan, getPlan, reverify } from '../services/fastpass'
import { formatLongDate } from '../utils/format'
import { BERTHS, GENDERS } from '../utils/schemas'
import { FASTPASS_PROMISE } from './FastPassNewPage'

export function FastPassPage() {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const q = useQuery({ queryKey: ['fastpass', id], queryFn: () => getPlan(id), retry: false, refetchInterval: 60000 })
  const remove = useMutation({
    mutationFn: () => deletePlan(id),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['fastpass-list'] }); announce('Your FastPass plan was removed.'); navigate('/fastpass') },
  })
  const p = q.data
  usePageTitle(p ? `FastPass for ${p.trainName}` : 'FastPass')

  if (q.isPending) return <div role="status" aria-label="Loading your plan" className="mx-auto max-w-3xl px-4 py-10"><div className="skeleton h-96" /></div>
  if (q.isError || !p) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">We could not find that plan</h1>
        <Link to="/fastpass" className="btn btn-primary mt-8">Go to my FastPass plans</Link>
      </div>
    )
  }

  async function start(e: FormEvent) {
    e.preventDefault()
    if (!password) { setError('Enter your password to continue.'); document.getElementById('fp-password')?.focus(); return }
    setError('')
    try {
      const proof = await reverify(password)
      setPassword('')
      navigate(`/book?schedule=${p!.scheduleId}&class=${p!.classCode}&from=${p!.departure.code}&to=${p!.arrival.code}&quota=TATKAL&plan=${p!.id}`, { state: { reverifyToken: proof.reverifyToken } })
    } catch (err) {
      const m = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'
      setError(m); announce(m, 'assertive')
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">FastPass: {p.trainName}</h1>
      <p className="mt-2 text-lg text-muted">Train {p.trainNumber}, {p.className} ({p.classCode}), {formatLongDate(p.departure.date)}</p>
      <p className="mt-1">{p.departure.time} {p.departure.name} to {p.arrival.time} {p.arrival.name}</p>
      <p className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">{FASTPASS_PROMISE}</p>

      <section className="card mt-6" aria-labelledby="open-title">
        <h2 id="open-title" className="text-xl font-bold">Tatkal booking</h2>
        {p.status === 'CLOSED' ? <p className="mt-2 text-lg">This journey has departed or been cancelled, so booking has closed.</p> : <div className="mt-2"><Countdown opensAt={p.opensAt} serverNow={p.serverNow} onOpen={() => void q.refetch()} /></div>}
        <p className="mt-2 text-muted">Tatkal seats left: {p.availableSeats}</p>
      </section>

      {p.status === 'OPEN' && (
        <section className="card mt-6" aria-labelledby="start-title">
          <h2 id="start-title" className="text-xl font-bold">Start booking</h2>
          <p className="mt-1 text-muted">For your safety, confirm your password again. You will then review your passengers and pay yourself.</p>
          <form onSubmit={start} noValidate className="mt-4 space-y-4">
            <TextField id="fp-password" name="fp-password" label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
            <button type="submit" className="btn btn-primary">Confirm password and continue</button>
          </form>
        </section>
      )}

      <section className="card mt-6" aria-labelledby="check-title">
        <h2 id="check-title" className="text-xl font-bold">Preparation checklist</h2>
        <ul className="mt-3 space-y-2">
          {p.checklist.map((c) => <li key={c.label}><span className="font-semibold">{c.done ? 'Done: ' : 'Not yet: '}</span>{c.label}</li>)}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="pax-title">
        <h2 id="pax-title" className="text-xl font-bold">Passengers</h2>
        <ul className="mt-3 space-y-2">
          {p.passengers.map((x, i) => <li key={i} className="card py-3">{x.fullName}, age {x.age}, {GENDERS.find((g) => g.value === x.gender)?.label}, berth: {BERTHS.find((b) => b.value === x.berthPreference)?.label}</li>)}
        </ul>
      </section>

      <section className="card mt-6"><FareTable fare={p.estimate} passengers={p.passengers.length} /><p className="mt-3 text-sm text-muted">This is an estimate from prototype fare rules.</p></section>

      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className="btn btn-secondary" disabled={remove.isPending} onClick={() => remove.mutate()}>Remove this plan</button>
        <Link to="/fastpass" className="btn btn-secondary">All my plans</Link>
      </div>
    </div>
  )
}
