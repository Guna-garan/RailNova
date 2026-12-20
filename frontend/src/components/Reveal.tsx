import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

type Variant = 'up' | 'left' | 'right' | 'scale'
type Tag = 'div' | 'section' | 'article' | 'li' | 'header' | 'figure'

interface Props {
  children: ReactNode
  as?: Tag
  variant?: Variant
  delay?: number
  className?: string
  style?: CSSProperties
  id?: string
  'aria-labelledby'?: string
  'aria-label'?: string
}

/**
 * Reveals content as it scrolls into view. Falls back to visible immediately when
 * IntersectionObserver is unavailable, and the CSS honours reduced-motion, so the
 * content is never hidden from assistive technology.
 */
export function Reveal({ children, as: Tag = 'div', variant = 'up', delay = 0, className = '', style, ...rest }: Props) {
  const ref = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.visible = 'true'
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.visible = 'true'
            observer.unobserve(el)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const mergedStyle: CSSProperties | undefined = delay
    ? ({ ...style, '--reveal-delay': `${delay}ms` } as CSSProperties)
    : style

  return (
    <Tag
      ref={ref as never}
      data-reveal={variant === 'up' ? undefined : variant}
      style={mergedStyle}
      className={className}
      {...rest}
    >
      {children}
    </Tag>
  )
}
