import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'
import { PLAN_ID, mockApi, planBody } from '../test/mockApi'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
const scan = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } }))
  .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
const NEW = '/fastpass/new?schedule=22222222-2222-2222-2222-222222222222&class=SL&from=MS&to=MDU'

beforeEach(() => {
  document.title = 'RailNova'
  useAuth.setState({ user: { id: 'u1', email: 'asha@example.com', fullName: 'Asha Raman', emailVerified: false, roles: ['PASSENGER'] }, status: 'signedIn' })
})

describe('FastPass', () => {
  it('counts down while waiting, shows the checklist, and offers no way to start early', async () => {
    mockApi({ [`/api/v1/fastpass/${PLAN_ID}`]: () => ({ body: planBody('WAITING') }) })
    renderAt(`/fastpass/${PLAN_ID}`)
    expect(await screen.findByRole('heading', { level: 1, name: /FastPass: Chennai Madurai Day Express/ })).toBeInTheDocument()
    expect(screen.getByText(/Booking opens in \d days?/)).toBeInTheDocument()
    expect(screen.getByText(/Passenger details added/).closest('li')).toHaveTextContent('Done: Passenger details added (1)')
    expect(screen.getByText(/Booking has opened/).closest('li')).toHaveTextContent('Not yet: Booking has opened')
    expect(screen.getByText(/does not skip queues, checks or railway rules/)).toBeInTheDocument()
    expect(screen.getByText(/Tatkal charge, 1 passenger/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm password and continue' })).not.toBeInTheDocument()
  })

  it('asks for the password again when booking opens, explains a wrong one, and carries on to booking with the proof', async () => {
    let attempts = 0
    mockApi({
      [`/api/v1/fastpass/${PLAN_ID}`]: () => ({ body: planBody('OPEN') }),
      '/api/v1/auth/reverify': (_u, init) => {
        attempts++
        return JSON.parse(String(init?.body)).password === 'right-password-1'
          ? { body: { reverifyToken: 'proof-token', expiresIn: 300 } }
          : { status: 401, body: { code: 'BAD_PASSWORD', message: 'That password is not correct.' } }
      },
    })
    renderAt(`/fastpass/${PLAN_ID}`)
    await userEvent.type(await screen.findByLabelText('Your password'), 'wrong-one')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm password and continue' }))
    expect(await screen.findByText('That password is not correct.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your password')).toHaveAttribute('aria-invalid', 'true')

    await userEvent.clear(screen.getByLabelText('Your password'))
    await userEvent.type(screen.getByLabelText('Your password'), 'right-password-1')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm password and continue' }))
    expect(await screen.findByRole('heading', { name: 'How many passengers are travelling?' })).toBeInTheDocument()
    expect(screen.getByText(/Tatkal booking\./)).toBeInTheDocument()
    expect(screen.getByLabelText('Number of passengers')).toBeDisabled()
    expect(attempts).toBe(2)
  })

  it('saves a plan from the passenger form, with plain error messages', async () => {
    const api = mockApi({ '/api/v1/fastpass': () => ({ status: 201, body: planBody('WAITING') }), [`/api/v1/fastpass/${PLAN_ID}`]: () => ({ body: planBody('WAITING') }) })
    renderAt(NEW)
    await userEvent.click(screen.getByRole('button', { name: 'Save my FastPass plan' }))
    expect(await screen.findByText('Enter the passenger’s age.')).toBeInTheDocument()
    expect(screen.getByLabelText('Age')).toHaveFocus()

    await userEvent.type(screen.getByLabelText('Age'), '34')
    await userEvent.selectOptions(screen.getByLabelText('Gender'), 'F')
    await userEvent.click(screen.getByRole('button', { name: 'Save my FastPass plan' }))
    expect(await screen.findByRole('heading', { level: 1, name: /FastPass: Chennai Madurai Day Express/ })).toBeInTheDocument()
    const call = api.mock.calls.find((c) => String(c[0]) === '/api/v1/fastpass' && (c[1] as RequestInit).method === 'POST')!
    expect(JSON.parse(String((call[1] as RequestInit).body))).toMatchObject({ travelClass: 'SL', from: 'MS', to: 'MDU', passengers: [{ fullName: 'Asha Raman', age: 34, gender: 'F' }] })
  })

  it('limits plans to four passengers', async () => {
    mockApi({})
    renderAt(NEW)
    for (let i = 0; i < 5; i++) { const add = screen.queryByRole('button', { name: 'Add another passenger' }); if (add) await userEvent.click(add) }
    await waitFor(() => expect(screen.getAllByRole('group', { name: /Passenger \d/ }).length).toBe(4))
    expect(screen.queryByRole('button', { name: 'Add another passenger' })).not.toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    mockApi({ [`/api/v1/fastpass/${PLAN_ID}`]: () => ({ body: planBody('OPEN') }) })
    renderAt(`/fastpass/${PLAN_ID}`)
    await screen.findByLabelText('Your password')
    expect(await scan()).toEqual([])
  })
})
