import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { MDU, MS, mockApi, searchBody } from '../test/mockApi'
import { addDaysIso, todayInIndia } from '../utils/format'

const stationHandler = (url: URL) => {
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  return { body: [MDU, MS].filter((s) => s.name.toLowerCase().startsWith(q) || s.code.toLowerCase() === q) }
}

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)

beforeEach(() => {
  document.documentElement.lang = 'en'
  useAuth.setState({ user: null, status: 'signedOut' })
})

describe('station picker', () => {
  it('finds stations and selects one with the keyboard', async () => {
    mockApi({ '/api/v1/stations/search': stationHandler })
    renderAt('/trains')
    const input = screen.getAllByRole('combobox')[0]
    await userEvent.type(input, 'mad')
    expect(await screen.findByRole('option', { name: /Madurai Junction/ })).toBeInTheDocument()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(input).toHaveValue('Madurai Junction (MDU)')
  })

  it('tells screen reader users when nothing matches', async () => {
    mockApi({ '/api/v1/stations/search': () => ({ body: [] }) })
    renderAt('/trains')
    await userEvent.type(screen.getAllByRole('combobox')[0], 'zzz')
    await waitFor(() => expect(screen.getAllByRole('status').some((n) => n.textContent === 'No stations found.')).toBe(true))
  })
})

describe('search form', () => {
  it('asks for missing stations in plain words and moves focus to the first problem', async () => {
    mockApi({ '/api/v1/stations/search': stationHandler })
    renderAt('/trains')
    await userEvent.click(screen.getByRole('button', { name: 'Search trains' }))
    expect(await screen.findByText('Choose a departure station from the list.')).toBeInTheDocument()
    expect(screen.getAllByRole('combobox')[0]).toHaveFocus()
    expect(screen.getAllByRole('combobox')[0]).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('results', () => {
  const route = '/trains?from=MS&to=MDU&date=2030-01-15'

  it('shows trains with times, availability in words and estimated fares', async () => {
    mockApi({ '/api/v1/stations/search': stationHandler, '/api/v1/trains/search': () => ({ body: searchBody }) })
    renderAt(route)
    expect(await screen.findByRole('heading', { level: 2, name: '1 train found' })).toBeInTheDocument()
    const card = screen.getByRole('article', { name: 'Chennai Madurai Day Express' })
    expect(within(card).getByText('06:10')).toBeInTheDocument()
    expect(within(card).getByText('Journey time 7 hours 30 minutes')).toBeInTheDocument()
    expect(within(card).getByText(/Sold out/)).toBeInTheDocument()
    expect(within(card).getByText(/Few seats left, 12 seats/)).toBeInTheDocument()
    expect(screen.getByText(/Prototype data/)).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({ '/api/v1/stations/search': stationHandler, '/api/v1/trains/search': () => ({ body: searchBody }) })
    renderAt(route)
    await screen.findByRole('article')
    document.title = 'RailNova'
    const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([])
  })

  it('explains an empty result and offers a way forward', async () => {
    mockApi({ '/api/v1/stations/search': stationHandler, '/api/v1/trains/search': () => ({ body: { ...searchBody, total: 0, results: [] } }) })
    renderAt(route)
    expect(await screen.findByText('No trains found for these choices.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose another date' })).toBeInTheDocument()
  })

  it('offers the next day when an empty search has no results', async () => {
    const day = addDaysIso(todayInIndia(), 1)
    const next = addDaysIso(day, 1)
    const fn = mockApi({
      '/api/v1/stations/search': stationHandler,
      '/api/v1/trains/search': () => ({ body: { ...searchBody, total: 0, results: [] } }),
    })
    renderAt(`/trains?from=MS&to=MDU&date=${day}`)
    await screen.findByText('No trains found for these choices.')
    await userEvent.click(screen.getByRole('button', { name: /Show trains for/ }))
    await waitFor(() => {
      const urls = fn.mock.calls.map((c) => String(c[0]))
      expect(urls.some((u) => u.includes(`date=${next}`))).toBe(true)
    })
    await waitFor(() => expect(document.getElementById('journey-date')).toHaveValue(next))
  })

  it('shows the server message and a retry button when the search fails', async () => {
    const fn = mockApi({
      '/api/v1/stations/search': stationHandler,
      '/api/v1/trains/search': () => ({ status: 400, body: { code: 'DATE_IN_PAST', message: 'Choose today or a later date.' } }),
    })
    renderAt(route)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(within(retry.parentElement!).getByText('Choose today or a later date.')).toBeInTheDocument()
    const before = fn.mock.calls.length
    await userEvent.click(retry)
    await waitFor(() => expect(fn.mock.calls.length).toBeGreaterThan(before))
  })

  it('sends the chosen filters to the server', async () => {
    const fn = mockApi({ '/api/v1/stations/search': stationHandler, '/api/v1/trains/search': () => ({ body: searchBody }) })
    renderAt(route)
    await screen.findByRole('article')
    await userEvent.selectOptions(screen.getByLabelText('Class'), 'CC')
    await waitFor(() => {
      const urls = fn.mock.calls.map((c) => String(c[0]))
      expect(urls.some((u) => u.includes('travelClass=CC'))).toBe(true)
    })
    vi.unstubAllGlobals()
  })
})
