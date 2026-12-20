import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { mockApi } from '../test/mockApi'

const as = (roles: string[]) => useAuth.setState({ user: { id: 'me', email: 'boss@example.com', fullName: 'Boss', emailVerified: true, roles }, status: 'signedIn' })
const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const users = { page: 0, size: 25, total: 2, items: [
  { id: 'me', email: 'boss@example.com', fullName: 'Boss', enabled: true, emailVerified: true, roles: 'ADMIN,PASSENGER', createdAt: new Date().toISOString() },
  { id: 'u2', email: 'asha@example.com', fullName: 'Asha', enabled: true, emailVerified: false, roles: 'PASSENGER', createdAt: new Date().toISOString() }] }
const handlers = { '/api/v1/admin/overview': () => ({ body: { users: 2, paymentsPending: 0, mode: 'Prototype and sandbox data. No real money is involved.', bookingsByStatus: { CONFIRMED: 3 } } }), '/api/v1/admin/users': () => ({ body: users }) }

beforeEach(() => { document.title = 'RailNova' })

describe('administration', () => {
  it('keeps passengers out', () => {
    as(['PASSENGER'])
    mockApi({})
    renderAt('/admin')
    expect(screen.getByRole('heading', { name: 'You do not have access to this page' })).toBeInTheDocument()
  })

  it('lets an administrator look and change, but never turn off their own account', async () => {
    as(['ADMIN', 'PASSENGER'])
    mockApi(handlers)
    renderAt('/admin')
    expect(await screen.findByText('Prototype and sandbox data. No real money is involved.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Users' }))
    expect(await screen.findByRole('cell', { name: 'asha@example.com' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Turn off/ })).toHaveLength(1)           // only Asha, not themselves
  })

  it('gives support staff a read-only view', async () => {
    as(['SUPPORT'])
    mockApi(handlers)
    renderAt('/admin')
    expect(await screen.findByText(/Changes need an administrator/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Users' }))
    await screen.findByRole('cell', { name: 'asha@example.com' })
    expect(screen.queryByRole('button', { name: /Turn off/ })).not.toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    as(['ADMIN'])
    mockApi(handlers)
    renderAt('/admin')
    await screen.findByText('Prototype and sandbox data. No real money is involved.')
    const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([])
  })
})
