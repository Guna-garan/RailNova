import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { mockApi } from '../test/mockApi'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const scan = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } }))
  .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)

beforeEach(() => { document.title = 'RailNova'; useAuth.setState({ user: null, status: 'signedOut' }) })

describe('forgotten password', () => {
  it('is reachable from sign in and gives the same calm answer for any email', async () => {
    mockApi({ '/api/v1/auth/forgot-password': () => ({ status: 202, body: { message: 'If that email has an account, we have sent a link to reset the password.' } }) })
    renderAt('/login')
    await userEvent.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Forgot your password?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Send me a link' }))
    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Email address'), 'asha@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send me a link' }))
    expect(await screen.findByText('If that email has an account, we have sent a link to reset the password.', { selector: 'p' })).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({})
    renderAt('/forgot-password')
    expect(await scan()).toEqual([])
  })
})

describe('choosing a new password', () => {
  it('explains rules in words, then confirms and points to sign in', async () => {
    const api = mockApi({ '/api/v1/auth/reset-password': () => ({ status: 204, body: null }) })
    renderAt('/reset-password?token=abc123')
    await userEvent.type(screen.getByLabelText('New password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Change my password' }))
    expect(await screen.findByText('Password must be at least 10 characters.')).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('New password'))
    await userEvent.type(screen.getByLabelText('New password'), 'BrandNewPass2025')
    await userEvent.click(screen.getByRole('button', { name: 'Change my password' }))
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeInTheDocument()
    expect(JSON.parse(String((api.mock.calls[0][1] as RequestInit).body))).toEqual({ token: 'abc123', newPassword: 'BrandNewPass2025' })
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('says a used or expired link is no longer valid and offers a new one', async () => {
    mockApi({ '/api/v1/auth/reset-password': () => ({ status: 400, body: { code: 'INVALID_LINK', message: 'This link is not valid or has expired. Please ask for a new one.' } }) })
    renderAt('/reset-password?token=old')
    await userEvent.type(screen.getByLabelText('New password'), 'BrandNewPass2025')
    await userEvent.click(screen.getByRole('button', { name: 'Change my password' }))
    expect(await screen.findByText(/This link is not valid or has expired/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ask for a new link' })).toHaveAttribute('href', '/forgot-password')
  })

  it('refuses a page with no token', () => {
    mockApi({})
    renderAt('/reset-password')
    expect(screen.getByRole('heading', { name: 'This link is not valid' })).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({})
    renderAt('/reset-password?token=abc')
    expect(await scan()).toEqual([])
  })
})

describe('confirming an email address', () => {
  it('confirms once with the link', async () => {
    const api = mockApi({ '/api/v1/auth/verify-email': () => ({ status: 204, body: null }) })
    renderAt('/verify-email?token=good')
    expect(await screen.findByRole('heading', { name: 'Email confirmed' })).toBeInTheDocument()
    expect(api.mock.calls.length).toBe(1)
  })

  it('explains a bad link and how to get a new one', async () => {
    mockApi({ '/api/v1/auth/verify-email': () => ({ status: 400, body: { code: 'INVALID_LINK', message: 'This link is not valid or has expired. Please ask for a new one.' } }) })
    renderAt('/verify-email?token=bad')
    expect(await screen.findByRole('heading', { name: 'We could not confirm your email' })).toBeInTheDocument()
    expect(screen.getByText(/Resend from your dashboard/i)).toBeInTheDocument()
  })

  it('reminds an unconfirmed passenger on the dashboard and can send the link again', async () => {
    useAuth.setState({ user: { id: 'u', email: 'asha@example.com', fullName: 'Asha Raman', emailVerified: false, roles: ['PASSENGER'] }, status: 'signedIn' })
    mockApi({
      '/api/v1/auth/resend-verification': () => ({ status: 204, body: null }),
      '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 0, items: [] } }),
      '/api/v1/fastpass': () => ({ body: [] }),
    })
    renderAt('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Please confirm your email address' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Send the link again' }))
    expect(await screen.findByText('We have sent a new link. It expires in 24 hours.')).toBeInTheDocument()
  })

  it('does not nag a passenger whose email is confirmed', async () => {
    useAuth.setState({ user: { id: 'u', email: 'asha@example.com', fullName: 'Asha Raman', emailVerified: true, roles: ['PASSENGER'] }, status: 'signedIn' })
    mockApi({ '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 0, items: [] } }), '/api/v1/fastpass': () => ({ body: [] }) })
    renderAt('/dashboard')
    await screen.findByText(/You have no bookings yet/)
    expect(screen.queryByRole('heading', { name: 'Please confirm your email address' })).not.toBeInTheDocument()
  })
})
