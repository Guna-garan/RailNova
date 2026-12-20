import { render } from '@testing-library/react'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { useAuth } from '../store/auth'

// jsdom cannot compute colours, so contrast is checked separately in a real browser.
async function violations() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}

describe.each([['/', 'Home'], ['/login', 'Sign in'], ['/register', 'Create account'], ['/missing', 'Not found']])(
  'accessibility of %s',
  (path) => {
    beforeEach(() => {
      document.documentElement.lang = 'en'
      document.title = 'RailNova'
      useAuth.setState({ user: null, status: 'signedOut' })
    })

    it('has no automatically detectable violations', async () => {
      render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
      expect(await violations()).toEqual([])
    })
  },
)
