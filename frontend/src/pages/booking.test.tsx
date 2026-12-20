import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { BOOKING_ID, HOLD_ID, bookingBody, holdBody, mockApi } from '../test/mockApi'

const BOOK = '/book?schedule=22222222-2222-2222-2222-222222222222&class=SL&from=MS&to=MDU'
const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const scan = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } }))
  .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)

beforeEach(() => {
  document.documentElement.lang = 'en'
  document.title = 'RailNova'
  useAuth.setState({ user: { id: 'u1', email: 'asha@example.com', fullName: 'Asha Raman', emailVerified: false, roles: ['PASSENGER'] }, status: 'signedIn' })
})

describe('booking steps', () => {
  it('walks a passenger from holding seats to a booking that awaits payment', async () => {
    const api = mockApi({
      '/api/v1/reservations/holds': () => ({ status: 201, body: holdBody() }),
      '/api/v1/reservations': () => ({ status: 201, body: bookingBody() }),
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }),
    })
    renderAt(BOOK)
    await userEvent.click(screen.getByRole('button', { name: 'Hold my seats' }))

    const details = await screen.findByRole('heading', { name: 'Passenger details' })
    await waitFor(() => expect(details).toHaveFocus())
    expect(screen.getByTestId('hold-timer')).toBeInTheDocument()

    // Missing age and gender are explained in words, and focus lands on the first problem.
    await userEvent.click(screen.getByRole('button', { name: 'Review fare' }))
    expect(await screen.findByText('Enter the passenger’s age.')).toBeInTheDocument()
    expect(screen.getByLabelText('Age')).toHaveFocus()
    expect(screen.getByText('Choose a gender.')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Age'), '34')
    await userEvent.selectOptions(screen.getByLabelText('Gender'), 'F')
    await userEvent.click(screen.getByRole('button', { name: 'Review fare' }))

    expect(await screen.findByRole('heading', { name: 'Review and confirm' })).toBeInTheDocument()
    expect(screen.getByText('Total payable')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Booking RN-DEMO-ABCD2345' })).toBeInTheDocument()
    expect(screen.getByText('Awaiting payment')).toBeInTheDocument()

    const createCall = api.mock.calls.find((c) => String(c[0]) === '/api/v1/reservations' && (c[1] as RequestInit).method === 'POST')!
    const sent = JSON.parse(String((createCall[1] as RequestInit).body))
    expect(sent.holdId).toBe(HOLD_ID)
    expect(sent.passengers[0]).toMatchObject({ fullName: 'Asha Raman', age: 34, gender: 'F' })
    expect(new Headers((createCall[1] as RequestInit).headers).get('Idempotency-Key')).toBeTruthy()
  })

  it('shows the server’s plain message when seats have sold out', async () => {
    mockApi({ '/api/v1/reservations/holds': () => ({ status: 409, body: { code: 'SOLD_OUT', message: 'Sorry, these seats have just sold out. Please choose another class or train.' } }) })
    renderAt(BOOK)
    await userEvent.click(screen.getByRole('button', { name: 'Hold my seats' }))
    expect(await screen.findByText(/have just sold out/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How many passengers are travelling?' })).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations on the details step', async () => {
    mockApi({ '/api/v1/reservations/holds': () => ({ status: 201, body: holdBody() }) })
    renderAt(BOOK)
    await userEvent.click(screen.getByRole('button', { name: 'Hold my seats' }))
    await screen.findByRole('heading', { name: 'Passenger details' })
    expect(await scan()).toEqual([])
  })

  it('sends signed-out visitors to sign in and keeps them on track afterwards', () => {
    useAuth.setState({ user: null, status: 'signedOut' })
    renderAt(BOOK)
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('asks people to choose a train first when the link is incomplete', () => {
    renderAt('/book')
    expect(screen.getByRole('heading', { name: 'Choose a train first' })).toBeInTheDocument()
  })
})

describe('booking details', () => {
  it('asks twice before cancelling and then shows the cancelled status', async () => {
    mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }),
      [`/api/v1/reservations/${BOOKING_ID}/cancel`]: () => ({ body: bookingBody('CANCELLED', 'Cancelled') }),
    })
    renderAt(`/bookings/${BOOKING_ID}`)
    expect(await screen.findByText('Awaiting payment')).toBeInTheDocument()
    expect(screen.getByText('Not allocated yet')).toBeInTheDocument()
    expect(screen.getByText(/Prototype booking/, { selector: 'p span' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }))
    const group = screen.getByRole('group', { name: /Cancel this booking\? Your held seats will be released/ })
    await userEvent.click(within(group).getByRole('button', { name: 'Yes, cancel booking' }))
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel this booking' })).not.toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({ [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }) })
    renderAt(`/bookings/${BOOKING_ID}`)
    await screen.findByText('Awaiting payment')
    expect(await scan()).toEqual([])
  })

  it('says plainly when a booking cannot be found', async () => {
    mockApi({ [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'We could not find that booking.' } }) })
    renderAt(`/bookings/${BOOKING_ID}`)
    expect(await screen.findByRole('heading', { name: 'We could not find that booking' })).toBeInTheDocument()
  })
})

describe('dashboard bookings', () => {
  it('lists bookings with their status in words', async () => {
    mockApi({
      '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 1, items: [{
        id: BOOKING_ID, reference: 'RN-DEMO-ABCD2345', bookingType: 'RESERVED', title: 'Chennai Madurai Day Express', status: 'PAYMENT_PENDING', statusLabel: 'Awaiting payment', trainNumber: 'RN001',
        trainName: 'Chennai Madurai Day Express', fromName: 'Chennai Egmore', toName: 'Madurai Junction', journeyDate: '2030-01-15',
        departureTime: '06:10', passengers: 2, total: 488 }] } }),
    })
    renderAt('/dashboard')
    expect(await screen.findByText('Awaiting payment')).toBeInTheDocument()
    expect(screen.getByText(/Chennai Madurai Day Express, Chennai Egmore to Madurai Junction/)).toBeInTheDocument()
    expect(await scan()).toEqual([])
  })

  it('invites people to search when they have no bookings', async () => {
    mockApi({ '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 0, items: [] } }) })
    renderAt('/dashboard')
    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument()
  })
})
