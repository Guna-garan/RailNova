import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { announce } from '../components/Announcer'
import { useAccessibility } from '../store/accessibility'
import { useAuth } from '../store/auth'
import { BOOKING_ID, bookingBody, mockApi, ticketBody } from '../test/mockApi'
import { departureSpeech, describe as describeCommand, parseCommand, ticketSpeech } from './commands'

const speak = vi.fn()
const cancel = vi.fn()

beforeEach(() => {
  speak.mockClear(); cancel.mockClear()
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; lang = ''; rate = 1; voice: unknown = null; constructor(t: string) { this.text = t } })
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak, cancel, pause: vi.fn(), resume: vi.fn(), getVoices: () => [] } })
  document.title = 'RailNova'
})
afterEach(() => { vi.unstubAllGlobals(); delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis })

describe('understanding requests', () => {
  it.each([
    ['Search trains from Chennai to Madurai', { kind: 'search', from: 'chennai', to: 'madurai' }],
    ['search trains from Chennai Egmore to Madurai Junction.', { kind: 'search', from: 'chennai egmore', to: 'madurai junction' }],
    ['Show my upcoming journeys', { kind: 'journeys' }],
    ['Track my train', { kind: 'track' }],
    ['Read my ticket details', { kind: 'readTicket' }],
    ['What is my departure time?', { kind: 'departure' }],
    ['go home', { kind: 'home' }],
  ])('"%s"', (text, expected) => { expect(parseCommand(text)).toEqual(expected) })

  it('does not guess at things it cannot do, such as booking or paying', () => {
    expect(parseCommand('book a ticket to Madurai')).toBeNull()
    expect(parseCommand('pay for my booking')).toBeNull()
    expect(parseCommand('cancel my booking')).toBeNull()
    expect(parseCommand('')).toBeNull()
  })

  it('describes a request back in plain words', () => {
    expect(describeCommand({ kind: 'search', from: 'chennai', to: 'madurai' })).toBe('Search trains from Chennai to Madurai')
  })

  it('reads a ticket as full sentences with the numbers spaced out', () => {
    const said = ticketSpeech(ticketBody() as never)
    expect(said).toContain('Ticket K 7 M 2 P 9 Q X 4 D.')
    expect(said).toContain('From Chennai Egmore, leaving at 06:10, to Madurai Junction, arriving at 13:40.')
    expect(said).toContain('Passenger 1: Asha Raman, seat 7.')
    expect(departureSpeech(bookingBody() as never)).toMatch(/leaves Chennai Egmore at 06:10/)
  })
})

describe('reading aloud', () => {
  it('speaks announcements only when the passenger has asked for that', () => {
    announce('Your booking is confirmed.')
    expect(speak).not.toHaveBeenCalled()
    useAccessibility.getState().setPref('textToSpeech', true)
    useAccessibility.getState().setPref('speechRate', 1.5)
    announce('Your booking is confirmed.')
    return waitFor(() => expect(speak).toHaveBeenCalledTimes(1)).then(() => {
      const u = speak.mock.calls[0][0]
      expect(u.text).toBe('Your booking is confirmed.')
      expect(u.rate).toBe(1.5)
      expect(u.lang).toBe('en-IN')
    })
  })

  it('speaks in the chosen language', () => {
    useAccessibility.getState().setPref('textToSpeech', true)
    useAccessibility.getState().setPref('language', 'ta')
    announce('வணக்கம்')
    return waitFor(() => expect(speak.mock.calls[0][0].lang).toBe('ta-IN'))
  })
})

describe('voice assistant', () => {
  beforeEach(() => useAuth.setState({ user: { id: 'u1', email: 'a@b.c', fullName: 'Asha', emailVerified: true, roles: ['PASSENGER'] }, status: 'signedIn' }))

  const open = async () => {
    render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Voice assistant' }))
  }

  it('shows what it understood and waits for a yes before doing anything', async () => {
    mockApi({ '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 0, items: [] } }) })
    await open()
    await userEvent.type(screen.getByLabelText('Your request'), 'show my upcoming journeys')
    await userEvent.click(screen.getByRole('button', { name: 'Understand my request' }))
    expect(await screen.findByText('I understood: Show your journeys.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: /Welcome/ })).not.toBeInTheDocument()   // nothing has happened yet
    await userEvent.click(screen.getByRole('button', { name: 'Do it' }))
    expect(await screen.findByRole('heading', { level: 1, name: /Welcome, Asha/ })).toBeInTheDocument()
  })

  it('can cancel, and says so kindly when it does not understand', async () => {
    mockApi({})
    await open()
    await userEvent.type(screen.getByLabelText('Your request'), 'track my train')
    await userEvent.click(screen.getByRole('button', { name: 'Understand my request' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('group', { name: /I understood/ })).not.toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Your request'))
    await userEvent.type(screen.getByLabelText('Your request'), 'pay for my booking')
    await userEvent.click(screen.getByRole('button', { name: 'Understand my request' }))
    expect(await screen.findByText(/Sorry, I did not understand that/)).toBeInTheDocument()
  })

  it('reads the latest confirmed ticket aloud', async () => {
    mockApi({
      '/api/v1/reservations': () => ({ body: { page: 0, size: 20, total: 1, items: [{ id: BOOKING_ID, reference: 'RN-DEMO-ABCD2345', bookingType: 'RESERVED', title: 'x', status: 'CONFIRMED', statusLabel: 'Confirmed', fromName: 'a', journeyDate: '2030-01-15', passengers: 1, total: 244 }] } }),
      [`/api/v1/tickets/${BOOKING_ID}`]: () => ({ body: ticketBody() }),
    })
    await open()
    await userEvent.type(screen.getByLabelText('Your request'), 'read my ticket details')
    await userEvent.click(screen.getByRole('button', { name: 'Understand my request' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Do it' }))
    await waitFor(() => expect(speak).toHaveBeenCalled())
    expect(speak.mock.calls[0][0].text).toContain('Passenger 1: Asha Raman, seat 7.')
  })

  it('never offers to book, pay or cancel by voice', async () => {
    mockApi({})
    await open()
    expect(screen.getByText(/booking, payment and cancelling always use the screen/)).toBeInTheDocument()
  })
})
