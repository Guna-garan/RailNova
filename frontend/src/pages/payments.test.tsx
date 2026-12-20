import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { BOOKING_ID, MDU, MS, PAYMENT_ID, bookingBody, mockApi, paymentBody, quoteBody, ticketBody } from '../test/mockApi'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const scan = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } }))
  .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
const stations = (url: URL) => {
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  return { body: [MDU, MS].filter((s) => s.name.toLowerCase().startsWith(q) || s.code.toLowerCase() === q) }
}

beforeEach(() => {
  document.documentElement.lang = 'en'
  document.title = 'RailNova'
  useAuth.setState({ user: { id: 'u1', email: 'asha@example.com', fullName: 'Asha Raman', emailVerified: false, roles: ['PASSENGER'] }, status: 'signedIn' })
})

describe('paying', () => {
  it('starts a sandbox payment, completes it, and shows the confirmed booking with its ticket', async () => {
    let started = false, confirmed = false
    const api = mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: confirmed ? bookingBody('CONFIRMED', 'Confirmed') : bookingBody() }),
      [`/api/v1/payments/by-booking/${BOOKING_ID}`]: () => started
        ? { body: confirmed ? paymentBody('SUCCEEDED', 'Paid', 'Your payment was received.') : paymentBody() }
        : { status: 404, body: { code: 'PAYMENT_NOT_FOUND', message: 'No payment has been started for this booking.' } },
      '/api/v1/payments': () => { started = true; return { status: 201, body: paymentBody() } },
      [`/api/v1/payments/${PAYMENT_ID}/sandbox-complete`]: () => { confirmed = true; return { body: paymentBody('SUCCEEDED', 'Paid', 'Your payment was received.') } },
    })
    renderAt(`/pay/${BOOKING_ID}`)

    expect(await screen.findByRole('heading', { name: 'Pay for your booking' })).toBeInTheDocument()
    expect(screen.getByText(/Sandbox payment\./)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Amount to pay: ₹244/ })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^Pay ₹244/ }))
    expect(await screen.findByText('Payment status: Being verified')).toBeInTheDocument()
    expect(screen.getAllByText(/Please do not make another payment/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /^Pay ₹244/ })).not.toBeInTheDocument()   // no second payment while one is open

    const call = api.mock.calls.find((c) => String(c[0]) === '/api/v1/payments')!
    expect(new Headers((call[1] as RequestInit).headers).get('Idempotency-Key')).toBeTruthy()
    expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({ bookingId: BOOKING_ID })   // the amount is never sent from the browser

    await userEvent.click(screen.getByRole('button', { name: 'Complete the payment' }))
    expect(await screen.findByText('Your booking is confirmed')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View your ticket' })).toHaveAttribute('href', `/tickets/${BOOKING_ID}`)
  })

  it('explains a failed payment in plain words and lets the passenger try again', async () => {
    mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }),
      [`/api/v1/payments/by-booking/${BOOKING_ID}`]: () => ({ body: paymentBody('FAILED', 'Failed', 'Your payment did not go through. You have not been charged. You can try again.') }),
    })
    renderAt(`/pay/${BOOKING_ID}`)
    expect(await screen.findByText(/You have not been charged/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try paying ₹244 again/ })).toBeInTheDocument()
  })

  it('never invites a second payment while the first has no answer yet', async () => {
    mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }),
      [`/api/v1/payments/by-booking/${BOOKING_ID}`]: () => ({ body: paymentBody('TIMED_OUT', 'No answer yet', 'We have not heard back about this payment yet. Please check its status before paying again.') }),
    })
    renderAt(`/pay/${BOOKING_ID}`)
    expect(await screen.findByRole('button', { name: 'Check payment status' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Pay ₹/ })).not.toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations while a payment is open', async () => {
    mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: bookingBody() }),
      [`/api/v1/payments/by-booking/${BOOKING_ID}`]: () => ({ body: paymentBody() }),
    })
    renderAt(`/pay/${BOOKING_ID}`)
    await screen.findByText('Sandbox gateway')
    expect(await scan()).toEqual([])
  })
})

describe('digital ticket', () => {
  it('shows every detail as text, with the QR code described and a manual fallback', async () => {
    mockApi({ [`/api/v1/tickets/${BOOKING_ID}`]: () => ({ body: ticketBody() }) })
    renderAt(`/tickets/${BOOKING_ID}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Your ticket' })).toBeInTheDocument()
    const qr = await screen.findByRole('img', { name: /QR code for ticket RN-T-K7M2P9QX4D/ })
    await waitFor(() => expect(qr.querySelector('svg')).not.toBeNull())
    expect(screen.getAllByText('RN-T-K7M2P9QX4D').length).toBeGreaterThan(1)       // written out, not only in the code
    expect(screen.getByText(/Seat 7\./)).toBeInTheDocument()
    expect(screen.getByText(/read out the two numbers below/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy ticket number/ })).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({ [`/api/v1/tickets/${BOOKING_ID}`]: () => ({ body: ticketBody() }) })
    renderAt(`/tickets/${BOOKING_ID}`)
    const qr = await screen.findByRole('img', { name: /QR code/ })
    await waitFor(() => expect(qr.querySelector('svg')).not.toBeNull())
    expect(await scan()).toEqual([])
  })

  it('says when a ticket is not ready yet', async () => {
    mockApi({ [`/api/v1/tickets/${BOOKING_ID}`]: () => ({ status: 404, body: { code: 'TICKET_NOT_FOUND', message: 'Your ticket is not ready yet.' } }) })
    renderAt(`/tickets/${BOOKING_ID}`)
    expect(await screen.findByRole('heading', { name: 'Your ticket is not ready yet' })).toBeInTheDocument()
  })
})

describe('cancelling a confirmed booking', () => {
  it('states the refund before asking, then shows the refunded status', async () => {
    mockApi({
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: { ...bookingBody('CONFIRMED', 'Confirmed'), refundIfCancelled: 439.2 } }),
      [`/api/v1/reservations/${BOOKING_ID}/cancel`]: () => ({ body: bookingBody('REFUNDED', 'Refunded') }),
    })
    renderAt(`/bookings/${BOOKING_ID}`)
    expect(await screen.findByText(/you will be refunded ₹439/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }))
    const group = screen.getByRole('group', { name: /₹439 refunded/ })
    await userEvent.click(within(group).getByRole('button', { name: 'Yes, cancel booking' }))
    expect(await screen.findByText('Refunded')).toBeInTheDocument()
  })
})

describe('unreserved and platform tickets', () => {
  it('shows the fare before booking, then creates the booking with one retry-safe key and moves on to payment', async () => {
    const api = mockApi({
      '/api/v1/stations/search': stations,
      '/api/v1/unreserved/quote': () => ({ body: quoteBody() }),
      '/api/v1/unreserved/bookings': () => ({ status: 201, body: { ...bookingBody(), bookingType: 'UNRESERVED', title: 'Unreserved ticket' } }),
      [`/api/v1/reservations/${BOOKING_ID}`]: () => ({ body: { ...bookingBody(), bookingType: 'UNRESERVED', title: 'Unreserved ticket' } }),
      [`/api/v1/payments/by-booking/${BOOKING_ID}`]: () => ({ status: 404, body: { code: 'PAYMENT_NOT_FOUND', message: 'none' } }),
    })
    renderAt('/unreserved')
    expect(screen.getByRole('heading', { level: 1, name: 'Unreserved tickets' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Unreserved' })).toHaveAttribute('aria-current', 'page')

    const [from, to] = screen.getAllByRole('combobox')
    await userEvent.type(from, 'chen'); await screen.findByRole('option', { name: /Chennai Egmore/ }); await userEvent.keyboard('{ArrowDown}{Enter}')
    await userEvent.type(to, 'mad'); await screen.findByRole('option', { name: /Madurai Junction/ }); await userEvent.keyboard('{ArrowDown}{Enter}')

    expect(await screen.findByText('Total payable')).toBeInTheDocument()
    expect(screen.getByText(/cannot be cancelled or refunded/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))

    expect(await screen.findByRole('heading', { name: 'Pay for your booking' })).toBeInTheDocument()
    const call = api.mock.calls.find((c) => String(c[0]) === '/api/v1/unreserved/bookings')!
    expect(JSON.parse(String((call[1] as RequestInit).body))).toMatchObject({ from: 'MS', to: 'MDU', journeyKind: 'SINGLE', category: 'ORDINARY', passengers: 1 })
    expect(new Headers((call[1] as RequestInit).headers).get('Idempotency-Key')).toBeTruthy()
  })

  it('asks for both stations in plain words', async () => {
    mockApi({ '/api/v1/stations/search': stations })
    renderAt('/unreserved')
    await userEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(await screen.findByText('Choose a departure station from the list.')).toBeInTheDocument()
    expect(screen.getAllByRole('combobox')[0]).toHaveFocus()
  })

  it('works out platform ticket fares and asks for a station first', async () => {
    mockApi({ '/api/v1/stations/search': stations, '/api/v1/platform/quote': () => ({ body: quoteBody('Platform ticket', 20) }) })
    renderAt('/platform')
    await userEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(await screen.findByText('Choose a station from the list.')).toBeInTheDocument()
    await userEvent.type(screen.getAllByRole('combobox')[0], 'mad'); await screen.findByRole('option', { name: /Madurai Junction/ }); await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(await screen.findByText('Platform ticket: your fare')).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations on the unreserved page', async () => {
    mockApi({ '/api/v1/stations/search': stations })
    renderAt('/unreserved')
    expect(await scan()).toEqual([])
  })
})
