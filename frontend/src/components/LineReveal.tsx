import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

type Tag = 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3'

interface Props {
  /** Each item becomes one masked line. Keep lines short so they read well on small screens. */
  lines: ReactNode[]
  as?: Tag
  className?: string
  lineClassName?: string
  /** Delay before the first line starts, in milliseconds. */
  delay?: number
  /** Gap between consecutive line reveals, in milliseconds. */
  stagger?: number
  id?: string
}

/**
 * Reveals copy line by line as it scrolls into view. Each line sits in a clipped
 * mask and slides up with a small stagger. Without IntersectionObserver, or when
 * motion is reduced, the text is shown immediately.
 */
export function LineReveal({
  lines,
  as: Tag = 'div',
  className = '',
  lineClassName = '',
  delay = 0,
  stagger = 90,
  id,
}: Props) {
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
          if (!entry.isIntersecting) continue
          el.dataset.visible = 'true'
          observer.unobserve(el)
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.12 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag ref={ref as never} id={id} className={`line-reveal ${className}`}>
      {lines.map((line, index) => (
        <Fragment key={index}>
          <span className={`line-reveal__line ${lineClassName}`}>
            <span
              className="line-reveal__text"
              style={{ '--line-delay': `${delay + index * stagger}ms` } as CSSProperties}
            >
              {line}
            </span>
          </span>
          {index < lines.length - 1 && ' '}
        </Fragment>
      ))}
    </Tag>
  )
}
