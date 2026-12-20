import {
  Children, cloneElement, isValidElement, useCallback, useEffect, useRef, useState,
  type CSSProperties, type FocusEvent, type MouseEvent, type ReactElement, type ReactNode,
} from 'react'

/**
 * Hover pill for a horizontal set of links or buttons. It follows the shared
 * AnimatedBackground example (a highlight that springs between items) using a
 * single measured pill, so the app keeps its small bundle and no layout
 * animation dependency.
 */
export interface AnimatedBackgroundTransition {
  type?: 'spring' | 'tween'
  bounce?: number
  duration?: number
}

interface Props {
  children: ReactNode
  /** The item that keeps the highlight when nothing is hovered or focused. */
  defaultValue?: string
  /** Classes for the moving highlight itself. */
  className?: string
  transition?: AnimatedBackgroundTransition
  enableHover?: boolean
  onValueChange?: (id: string | null) => void
}

interface ChildProps {
  'data-id'?: string
  'data-checked'?: 'true' | 'false'
  className?: string
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  onClick?: (event: MouseEvent<HTMLElement>) => void
}

interface PillBox {
  x: number
  y: number
  width: number
  height: number
}

export function AnimatedBackground({
  children,
  defaultValue,
  className = '',
  transition = {},
  enableHover = false,
  onValueChange,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<string | null>(defaultValue ?? null)
  const [box, setBox] = useState<PillBox | null>(null)

  const setActive = useCallback((id: string | null) => {
    setActiveId(id)
    onValueChange?.(id)
  }, [onValueChange])

  useEffect(() => {
    setActiveId(defaultValue ?? null)
  }, [defaultValue])

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track || !activeId) {
      setBox(null)
      return
    }
    const item = Array.from(track.querySelectorAll<HTMLElement>('[data-id]'))
      .find((element) => element.dataset.id === activeId)
    if (!item) {
      setBox(null)
      return
    }
    setBox({
      x: item.offsetLeft,
      y: item.offsetTop,
      width: item.offsetWidth,
      height: item.offsetHeight,
    })
  }, [activeId])

  useEffect(() => {
    measure()
    const track = trackRef.current
    const observer = track && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (track && observer) observer.observe(track)
    window.addEventListener('resize', measure)

    let cancelled = false
    document.fonts?.ready.then(() => { if (!cancelled) measure() }).catch(() => undefined)

    return () => {
      cancelled = true
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  const duration = Math.max(0, (transition.duration ?? 0.3) * 1000)
  const easing = transition.type === 'spring'
    ? 'cubic-bezier(0.34, 1.56, 0.64, 1)'
    : 'cubic-bezier(0.4, 0, 0.2, 1)'
  const pillStyle: CSSProperties = {
    transform: box ? `translate(${box.x}px, ${box.y}px)` : 'translate(0px, 0px)',
    width: box?.width ?? 0,
    height: box?.height ?? 0,
    opacity: box ? 1 : 0,
    transition: `transform ${duration}ms ${easing}, width ${duration}ms ${easing}, height ${duration}ms ${easing}, opacity 160ms linear`,
  }

  const items = Children.toArray(children)
    .filter(isValidElement)
    .map((child, index) => {
      const element = child as ReactElement<ChildProps>
      const id = element.props['data-id'] ?? String(index)
      const original = element.props
      const interaction = enableHover
        ? {
            onMouseEnter: (event: MouseEvent<HTMLElement>) => { original.onMouseEnter?.(event); setActive(id) },
            onMouseLeave: (event: MouseEvent<HTMLElement>) => { original.onMouseLeave?.(event); setActive(defaultValue ?? null) },
            onFocus: (event: FocusEvent<HTMLElement>) => { original.onFocus?.(event); setActive(id) },
            onBlur: (event: FocusEvent<HTMLElement>) => { original.onBlur?.(event); setActive(defaultValue ?? null) },
          }
        : {
            onClick: (event: MouseEvent<HTMLElement>) => { original.onClick?.(event); setActive(id) },
          }

      return cloneElement(element, {
        key: element.key ?? id,
        'data-checked': activeId === id ? 'true' : 'false',
        ...interaction,
      })
    })

  return (
    <div ref={trackRef} className="relative flex items-center">
      <span aria-hidden="true" className={`pointer-events-none absolute left-0 top-0 ${className}`} style={pillStyle} />
      {items}
    </div>
  )
}
