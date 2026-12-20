import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LineReveal } from './LineReveal'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LineReveal', () => {
  it('shows its lines immediately without IntersectionObserver and keeps the heading name', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<LineReveal as="h2" lines={['Beat the Tatkal rush,', 'not the rules.']} />)
    const heading = screen.getByRole('heading', { level: 2, name: 'Beat the Tatkal rush, not the rules.' })
    expect(heading).toHaveAttribute('data-visible', 'true')
    expect(heading.querySelectorAll('.line-reveal__line')).toHaveLength(2)
  })

  it('reveals the lines when the observer reports the heading is in view', () => {
    let callback: IntersectionObserverCallback | undefined
    const observe = vi.fn()
    const disconnect = vi.fn()
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) { callback = cb }
      observe = observe
      unobserve = vi.fn()
      disconnect = disconnect
      takeRecords = () => []
      root = null
      rootMargin = ''
      thresholds = []
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    render(<LineReveal as="h1" lines={['Your Journey.', 'Infinite Possibilities.']} />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Your Journey. Infinite Possibilities.' })
    expect(heading).not.toHaveAttribute('data-visible')
    expect(observe).toHaveBeenCalledWith(heading)
    callback?.([{ isIntersecting: true, target: heading } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(heading).toHaveAttribute('data-visible', 'true')
  })
})
