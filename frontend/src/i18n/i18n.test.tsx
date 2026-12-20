import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAccessibility } from '../store/accessibility'
import { useAuth } from '../store/auth'
import { mockApi } from '../test/mockApi'
import { translate } from './messages'

beforeEach(() => { document.title = 'RailNova'; useAuth.setState({ user: null, status: 'signedOut' }) })

describe('languages', () => {
  it('falls back to English for anything not translated', () => {
    expect(translate('en', 'nav.home')).toBe('Home')
    expect(translate('ta', 'nav.home')).toBe('முகப்பு')
    expect(translate('hi', 'nav.home')).toBe('होम')
    expect(translate('hi', 'offline.cached', { time: '10:30' })).toContain('10:30')
  })

  it('shows the interface in Tamil and marks the page language, so screen readers use the right voice', async () => {
    mockApi({})
    useAccessibility.getState().setPref('language', 'ta')
    render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>)
    expect(screen.getAllByRole('link', { name: 'முகப்பு' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('உங்கள் பயணம்.')
    expect(screen.getAllByRole('button', { name: 'ரயில்களைத் தேடு' }).length).toBeGreaterThan(0)
  })

  it('lets people change language from the accessibility dialog and applies it at once', async () => {
    mockApi({})
    render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Accessibility' }))
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'hi')
    expect(useAccessibility.getState().prefs.language).toBe('hi')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('आपकी यात्रा।')
  })
})
