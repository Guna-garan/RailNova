import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'

describe('sign in form', () => {
  beforeEach(() => useAuth.setState({ user: null, status: 'signedOut' }))

  it('explains missing details in words and ties each message to its field', async () => {
    render(<MemoryRouter initialEntries={['/login']}><AppRoutes /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    const email = screen.getByLabelText('Email address')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(email.getAttribute('aria-describedby')).toContain('email-error')
  })

  it('lets people reveal the password with a labelled toggle', async () => {
    render(<MemoryRouter initialEntries={['/login']}><AppRoutes /></MemoryRouter>)
    const field = screen.getByLabelText('Password')
    expect(field).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(field).toHaveAttribute('type', 'text')
  })
})

describe('protected pages', () => {
  it('send signed-out visitors to sign in', () => {
    useAuth.setState({ user: null, status: 'signedOut' })
    render(<MemoryRouter initialEntries={['/dashboard']}><AppRoutes /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })
})
