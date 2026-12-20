import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OfflineBanner } from '../components/OfflineBanner'
import { ApiError, get, post, setCacheScope } from '../services/api'
import { useAuth } from '../store/auth'
import { clearCache, loadCache, saveCache } from './cache'
import { useOffline } from './status'

const tick = () => new Promise((r) => setTimeout(r, 30))
const online = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })))
const offline = () => vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

beforeEach(async () => {
  await clearCache()
  setCacheScope(null)
  useOffline.setState({ online: true, cachedAt: null })
})

describe('saved information', () => {
  it('stores and returns what was saved, with the time', async () => {
    await saveCache('k', { a: 1 })
    const saved = await loadCache('k')
    expect(saved?.data).toEqual({ a: 1 })
    expect(Date.now() - (saved?.savedAt ?? 0)).toBeLessThan(5000)
    await clearCache()
    expect(await loadCache('k')).toBeNull()
  })

  it('shows the last saved ticket when the connection is gone, and says it is a saved copy', async () => {
    setCacheScope('user-1')
    online({ ticketNumber: 'RN-T-1' })
    expect(await get('/api/v1/tickets/abc')).toEqual({ ticketNumber: 'RN-T-1' })
    await tick()
    offline()
    expect(await get('/api/v1/tickets/abc')).toEqual({ ticketNumber: 'RN-T-1' })
    expect(useOffline.getState().cachedAt).not.toBeNull()
  })

  it('clears the "saved copy" notice as soon as fresh information arrives', async () => {
    setCacheScope('user-1')
    useOffline.setState({ cachedAt: Date.now() })
    online({ ok: true })
    await get('/api/v1/tickets/abc')
    expect(useOffline.getState().cachedAt).toBeNull()
  })

  it('never shows one person’s saved information to another', async () => {
    setCacheScope('user-1')
    online({ secret: 'ticket of user 1' })
    await get('/api/v1/tickets/abc')
    await tick()
    setCacheScope('user-2')
    offline()
    await expect(get('/api/v1/tickets/abc')).rejects.toBeInstanceOf(ApiError)
  })

  it('wipes everything on sign-out, so a shared device keeps nothing', async () => {
    setCacheScope('user-1')
    online({ x: 1 })
    await get('/api/v1/tickets/abc')
    await tick()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })))
    useAuth.setState({ user: { id: 'user-1', email: 'a@b.c', fullName: 'A', emailVerified: true, roles: ['PASSENGER'] }, status: 'signedIn' })
    await useAuth.getState().logout()
    setCacheScope('user-1')
    offline()
    await expect(get('/api/v1/tickets/abc')).rejects.toBeInstanceOf(ApiError)
  })

  it('never pretends that a booking, payment or cancellation worked without a connection', async () => {
    setCacheScope('user-1')
    offline()
    await expect(post('/api/v1/reservations/abc/cancel')).rejects.toMatchObject({ status: 0 })
    await expect(post('/api/v1/payments', { bookingId: 'x' })).rejects.toMatchObject({ status: 0 })
  })

  it('does not save live payment status or sign-in calls', async () => {
    setCacheScope('user-1')
    online({ status: 'PENDING' })
    await get('/api/v1/payments/some-id')
    await tick()
    offline()
    await expect(get('/api/v1/payments/some-id')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('offline notice', () => {
  it('stays quiet while online with fresh information', () => {
    render(<OfflineBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('says you are offline, what still works and what needs a connection', () => {
    useOffline.setState({ online: false })
    render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent("You're offline. Your saved journey details are still available.")
    expect(screen.getByRole('status')).toHaveTextContent('Booking, payment and live tracking need a connection.')
  })

  it('shows when the information on screen was saved', () => {
    useOffline.setState({ online: true, cachedAt: new Date('2030-01-15T10:30:00').getTime() })
    render(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent(/Some information shown was saved on .*2030.*It may be out of date\./)
  })
})
