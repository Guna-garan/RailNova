import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { TRAIN_ID, mockApi, trackingBody } from '../test/mockApi'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const scan = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } }))
  .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)

beforeEach(() => {
  document.title = 'RailNova'
  useAuth.setState({ user: null, status: 'signedOut' })
})

describe('train tracking', () => {
  it('says where the train is in words, always labels the data as a simulation, and lists every station with its state', async () => {
    mockApi({ [`/api/v1/tracking/trains/${TRAIN_ID}`]: () => ({ body: trackingBody() }) })
    renderAt(`/track/${TRAIN_ID}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Chennai Madurai Day Express' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Simulation Mode - Not Live Railway Data')
    expect(screen.getAllByText(/between Villupuram Junction and Tiruchirappalli Junction/).length).toBeGreaterThan(0)
    expect(screen.getByText('5 minutes late')).toBeInTheDocument()
    expect(screen.getByText('Tiruchirappalli Junction, expected 10:10')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: '' })
    expect(list).toBeInTheDocument()
    expect(screen.getAllByText('Passed').length).toBe(2)
    expect(screen.getAllByText('Coming up').length).toBe(2)
    expect(screen.getByText(/Simulated from the prototype timetable/)).toBeInTheDocument()
  })

  it('offers an optional map and 3D view, and says plainly when the device cannot draw them', async () => {
    mockApi({ [`/api/v1/tracking/trains/${TRAIN_ID}`]: () => ({ body: trackingBody() }) })
    renderAt(`/track/${TRAIN_ID}`)
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByRole('button', { name: 'Text only' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Show 3D view' }))
    expect(await screen.findByText(/The 3D view is not available on this device/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show map' }))
    expect(await screen.findByText(/The map is not available on this device/)).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({ [`/api/v1/tracking/trains/${TRAIN_ID}`]: () => ({ body: trackingBody() }) })
    renderAt(`/track/${TRAIN_ID}`)
    await screen.findByRole('heading', { level: 1 })
    expect(await scan()).toEqual([])
  })

  it('explains when tracking is unavailable and offers a retry', async () => {
    mockApi({ [`/api/v1/tracking/trains/${TRAIN_ID}`]: () => ({ status: 503, body: { code: 'TRACKING_UNAVAILABLE', message: 'Tracking is temporarily unavailable. Please try again soon.' } }) })
    renderAt(`/track/${TRAIN_ID}`)
    expect(await screen.findByRole('heading', { name: 'Tracking is temporarily unavailable' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('finds a train by number', async () => {
    mockApi({ '/api/v1/trains/lookup': () => ({ body: [{ id: TRAIN_ID, number: 'RN001', name: 'Chennai Madurai Day Express' }] }) })
    renderAt('/track')
    await userEvent.type(screen.getByLabelText('Train number or name'), 'RN001')
    const link = await screen.findByRole('link', { name: /Chennai Madurai Day Express/ })
    expect(within(link).getByText('Train RN001')).toBeInTheDocument()
    expect(link).toHaveAttribute('href', `/track/${TRAIN_ID}`)
  })
})
