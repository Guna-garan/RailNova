import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { announce } from '../components/Announcer'
import { DataTable } from '../components/DataTable'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/api'
import * as admin from '../services/admin'
import { useAuth } from '../store/auth'
import { formatInr } from '../utils/format'

const TABS = ['Overview', 'Bookings', 'Payments', 'Users', 'Trains', 'Stations', 'Fares', 'Audit log', 'Health'] as const
type Tab = (typeof TABS)[number]
const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
const msg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

function Pager({ page, total, size = 25, onPage }: { page: number; total: number; size?: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size))
  return (
    <div className="mt-4 flex items-center gap-3">
      <button type="button" className="btn btn-secondary" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous page</button>
      <p role="status">Page {page + 1} of {pages}, {total} in total</p>
      <button type="button" className="btn btn-secondary" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Next page</button>
    </div>
  )
}

function Facts({ data }: { data?: Record<string, unknown> }) {
  if (!data) return <div className="skeleton h-40" role="status" aria-label="Loading" />
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="card py-4"><dt className="text-sm text-muted">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</dt>
          <dd className="text-lg font-bold">{typeof v === 'object' && v ? Object.entries(v as object).map(([a, b]) => `${a}: ${b}`).join(', ') || 'None' : String(v)}</dd></div>
      ))}
    </dl>
  )
}

export function AdminPage() {
  usePageTitle('Administration')
  const me = useAuth((s) => s.user)
  const canEdit = Boolean(me?.roles.includes('ADMIN'))
  const client = useQueryClient()
  const [tab, setTab] = useState<Tab>('Overview')
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [note, setNote] = useState('')
  const go = (t: Tab) => { setTab(t); setPage(0); setStatus(''); setNote('') }
  const done = (m: string) => { setNote(m); announce(m); void client.invalidateQueries() }
  const fail = (e: unknown) => { setNote(msg(e)); announce(msg(e), 'assertive') }

  const ov = useQuery({ queryKey: ['a-ov'], queryFn: admin.overview, enabled: tab === 'Overview' })
  const hl = useQuery({ queryKey: ['a-hl'], queryFn: admin.health, enabled: tab === 'Health' })
  const bk = useQuery({ queryKey: ['a-bk', status, page], queryFn: () => admin.bookings(status, page), enabled: tab === 'Bookings' })
  const pm = useQuery({ queryKey: ['a-pm', status, page], queryFn: () => admin.payments(status, page), enabled: tab === 'Payments' })
  const us = useQuery({ queryKey: ['a-us', search, page], queryFn: () => admin.users(search, page), enabled: tab === 'Users' })
  const tr = useQuery({ queryKey: ['a-tr'], queryFn: admin.trains, enabled: tab === 'Trains' })
  const st = useQuery({ queryKey: ['a-st'], queryFn: admin.stations, enabled: tab === 'Stations' })
  const fr = useQuery({ queryKey: ['a-fr'], queryFn: admin.fares, enabled: tab === 'Fares' })
  const au = useQuery({ queryKey: ['a-au', page], queryFn: () => admin.audit(page), enabled: tab === 'Audit log' })

  const toggleUser = useMutation({ mutationFn: (u: admin.UserRow) => admin.setUserEnabled(u.id, !u.enabled), onSuccess: () => done('User updated.'), onError: fail })
  const toggleTrain = useMutation({ mutationFn: (t: admin.TrainRow) => admin.setTrainActive(t.id, !t.active), onSuccess: () => done('Train updated.'), onError: fail })
  const [runDate, setRunDate] = useState('')
  const cancelRun = useMutation({ mutationFn: (id: string) => admin.cancelRun(id, runDate), onSuccess: (r) => done(`Run cancelled. ${r.bookingsAffected} bookings were affected and refunds started.`), onError: fail })
  const [fareDraft, setFareDraft] = useState<Record<string, string>>({})
  const saveFare = useMutation({ mutationFn: (k: string) => admin.setFare(k, Number(fareDraft[k])), onSuccess: () => done('Fare setting saved.'), onError: fail })
  const [stn, setStn] = useState({ code: '', name: '', state: '', latitude: '', longitude: '' })
  const saveStn = useMutation({
    mutationFn: () => admin.saveStation({ code: stn.code, name: stn.name, state: stn.state || undefined, latitude: stn.latitude ? Number(stn.latitude) : undefined, longitude: stn.longitude ? Number(stn.longitude) : undefined }),
    onSuccess: () => { done('Station saved.'); setStn({ code: '', name: '', state: '', latitude: '', longitude: '' }) }, onError: fail,
  })

  let body: ReactNode = null
  if (tab === 'Overview') body = <Facts data={ov.data} />
  if (tab === 'Health') body = <Facts data={hl.data} />
  if (tab === 'Bookings' && bk.data) body = (<>
    <label className="mb-1 block font-medium" htmlFor="b-status">Status</label>
    <select id="b-status" className="field mb-4 max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
      <option value="">All</option>{['PAYMENT_PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}
    </select>
    <DataTable caption="Bookings" rowKey={(r) => r.id} rows={bk.data.items} columns={[
      { header: 'Reference', cell: (r) => r.reference }, { header: 'Type', cell: (r) => r.type }, { header: 'Status', cell: (r) => r.status },
      { header: 'Passenger', cell: (r) => r.userEmail }, { header: 'Total', cell: (r) => formatInr(r.total) }, { header: 'Journey date', cell: (r) => r.journeyDate }, { header: 'Created', cell: (r) => when(r.createdAt) }]} />
    <Pager page={page} total={bk.data.total} onPage={setPage} /></>)
  if (tab === 'Payments' && pm.data) body = (<>
    <label className="mb-1 block font-medium" htmlFor="p-status">Status</label>
    <select id="p-status" className="field mb-4 max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
      <option value="">All</option>{['PENDING', 'SUCCEEDED', 'FAILED', 'TIMED_OUT', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}
    </select>
    <DataTable caption="Payments" rowKey={(r) => r.id} rows={pm.data.items} columns={[
      { header: 'Booking', cell: (r) => r.bookingReference }, { header: 'Status', cell: (r) => r.status }, { header: 'Amount', cell: (r) => formatInr(r.amount) },
      { header: 'Provider', cell: (r) => `${r.provider} (${r.mode.toLowerCase()})` }, { header: 'Created', cell: (r) => when(r.createdAt) }]} />
    <Pager page={page} total={pm.data.total} onPage={setPage} /></>)
  if (tab === 'Users' && us.data) body = (<>
    <label className="mb-1 block font-medium" htmlFor="u-search">Search by name or email</label>
    <input id="u-search" className="field mb-4 max-w-md" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} />
    <DataTable caption="Users" rowKey={(r) => r.id} rows={us.data.items} columns={[
      { header: 'Name', cell: (r) => r.fullName }, { header: 'Email', cell: (r) => r.email }, { header: 'Roles', cell: (r) => r.roles }, { header: 'Account', cell: (r) => (r.enabled ? 'Active' : 'Turned off') },
      { header: 'Actions', cell: (r) => canEdit && r.id !== me?.id ? <button type="button" className="btn btn-secondary min-h-[40px] px-4" onClick={() => toggleUser.mutate(r)}>{r.enabled ? 'Turn off' : 'Turn on'}<span className="sr-only"> {r.email}</span></button> : null }]} />
    <Pager page={page} total={us.data.total} onPage={setPage} /></>)
  if (tab === 'Trains' && tr.data) body = (<>
    {canEdit && (<div className="card mb-4 space-y-3"><h2 className="text-lg font-bold">Cancel one run of a train</h2>
      <label htmlFor="run-date" className="block font-medium">Date of the run</label><input id="run-date" type="date" className="field max-w-xs" value={runDate} onChange={(e) => setRunDate(e.target.value)} />
      <p className="text-sm text-muted">Paid passengers are refunded in full and every affected booking is cancelled. Choose a train below to cancel its run on this date.</p></div>)}
    <DataTable caption="Trains" rowKey={(r) => r.id} rows={tr.data} columns={[
      { header: 'Number', cell: (r) => r.number }, { header: 'Name', cell: (r) => r.name }, { header: 'Status', cell: (r) => (r.active ? 'Running' : 'Turned off') },
      { header: 'Actions', cell: (r) => canEdit ? (<div className="flex gap-2">
        <button type="button" className="btn btn-secondary min-h-[40px] px-4" onClick={() => toggleTrain.mutate(r)}>{r.active ? 'Turn off' : 'Turn on'}<span className="sr-only"> {r.name}</span></button>
        <button type="button" className="btn btn-secondary min-h-[40px] px-4" disabled={!runDate} onClick={() => cancelRun.mutate(r.id)}>Cancel run<span className="sr-only"> of {r.name}</span></button></div>) : null }]} /></>)
  if (tab === 'Stations' && st.data) body = (<>
    {canEdit && (<form className="card mb-4 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); saveStn.mutate() }}>
      <h2 className="text-lg font-bold sm:col-span-2">Add or update a station</h2>
      {(['code', 'name', 'state', 'latitude', 'longitude'] as const).map((f) => (<div key={f}><label htmlFor={`s-${f}`} className="mb-1 block font-medium capitalize">{f}</label>
        <input id={`s-${f}`} className="field" value={stn[f]} onChange={(e) => setStn({ ...stn, [f]: e.target.value })} required={f === 'code' || f === 'name'} /></div>))}
      <button type="submit" className="btn btn-primary sm:col-span-2">Save station</button></form>)}
    <DataTable caption="Stations" rowKey={(r) => r.code} rows={st.data} columns={[{ header: 'Code', cell: (r) => r.code }, { header: 'Name', cell: (r) => r.name }, { header: 'State', cell: (r) => r.state ?? '' }, { header: 'Position', cell: (r) => (r.latitude != null ? `${r.latitude}, ${r.longitude}` : '') }]} /></>)
  if (tab === 'Fares' && fr.data) body = (
    <DataTable caption="Fare and rule settings" rowKey={(r) => r.key} rows={fr.data} columns={[
      { header: 'Setting', cell: (r) => <><span className="font-semibold">{r.key}</span><br /><span className="text-muted">{r.description}</span></> },
      { header: 'Value', cell: (r) => canEdit ? (<div className="flex items-center gap-2"><label htmlFor={`f-${r.key}`} className="sr-only">New value for {r.key}</label>
        <input id={`f-${r.key}`} className="field min-h-[40px] max-w-[8rem] py-1" inputMode="decimal" value={fareDraft[r.key] ?? String(r.value)} onChange={(e) => setFareDraft({ ...fareDraft, [r.key]: e.target.value })} />
        <button type="button" className="btn btn-secondary min-h-[40px] px-4" onClick={() => saveFare.mutate(r.key)}>Save<span className="sr-only"> {r.key}</span></button></div>) : String(r.value) }]} />)
  if (tab === 'Audit log' && au.data) body = (<><DataTable caption="Audit log" rowKey={(r) => String(r.id)} rows={au.data.items} columns={[
    { header: 'When', cell: (r) => when(r.at) }, { header: 'Who', cell: (r) => r.actor ?? 'System' }, { header: 'Action', cell: (r) => r.action }, { header: 'Item', cell: (r) => `${r.entityType ?? ''} ${r.entityId ?? ''}` }]} />
    <Pager page={page} total={au.data.total} onPage={setPage} /></>)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Administration</h1>
      <p className="mt-2 text-muted">{canEdit ? 'You can view and change settings.' : 'You can view information. Changes need an administrator.'}</p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Sections">
        {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} className={`btn min-h-[44px] px-5 ${tab === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => go(t)}>{t}</button>)}
      </div>
      {note && <p role="status" className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3">{note}</p>}
      <section className="mt-6" aria-labelledby="tab-title"><h2 id="tab-title" className="mb-4 text-2xl font-bold">{tab}</h2>{body ?? <div className="skeleton h-40" role="status" aria-label="Loading" />}</section>
    </div>
  )
}
