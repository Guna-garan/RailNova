import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextReveal } from './TextReveal'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('TextReveal', () => {
  it('shows readable copy without IntersectionObserver and keeps it out of the heading role', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const { container } = render(<TextReveal text="Every journey starts with a clear plan." />)
    const wrapper = container.querySelector('.line-reveal')
    expect(wrapper).toHaveAttribute('data-visible', 'true')
    expect(container.querySelector('.line-reveal__line')).toHaveTextContent('Every journey starts with a clear plan.')
    expect(container.querySelector('.line-reveal__measure')).toHaveAttribute('aria-hidden', 'true')
  })

  it('reveals its lines when the observer reports it is in view', () => {
    let callback: IntersectionObserverCallback | undefined
    const observe = vi.fn()
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) { callback = cb }
      observe = observe
      unobserve = vi.fn()
      disconnect = vi.fn()
      takeRecords = () => []
      root = null
      rootMargin = ''
      thresholds = []
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    const { container } = render(<TextReveal as="p" text="The same clear steps, whichever way you travel." />)
    const wrapper = container.querySelector('.line-reveal')
    expect(wrapper).not.toHaveAttribute('data-visible')
    expect(observe).toHaveBeenCalledWith(wrapper)
    callback?.([{ isIntersecting: true, target: wrapper } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(wrapper).toHaveAttribute('data-visible', 'true')
  })

  it('keeps an optional id on the wrapper for headings', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<TextReveal as="h2" id="faq-title" text="Frequently asked questions" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' })).toHaveAttribute('id', 'faq-title')
  })
})
