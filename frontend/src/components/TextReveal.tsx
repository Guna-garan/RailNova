import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

type Tag = 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3'

interface Props {
  /** Plain text. It is split into the lines the browser actually renders. */
  text: string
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
 * Line-by-line reveal for body copy. Unlike LineReveal, the caller does not have
 * to guess where lines break: the text is measured at its real width, split into
 * visual lines, and re-measured when the layout or fonts change. Without
 * IntersectionObserver, or when motion is reduced, the copy is shown immediately.
 */
export function TextReveal({
  text,
  as: Tag = 'p',
  className = '',
  lineClassName = '',
  delay = 0,
  stagger = 80,
  id,
}: Props) {
  const ref = useRef<HTMLElement | null>(null)
  const measureRef = useRef<HTMLSpanElement | null>(null)
  const [lines, setLines] = useState<string[]>([text])

  useLayoutEffect(() => {
    const wrapper = ref.current
    const measure = measureRef.current
    if (!wrapper || !measure) return
    const node = measure.firstChild
    let cancelled = false

    const split = () => {
      if (cancelled) return
      try {
        if (!node || node.nodeType !== Node.TEXT_NODE) throw new Error('No text node')
        const range = document.createRange()
        const words = Array.from(text.matchAll(/\S+/g))
        if (words.length === 0) {
          setLines([])
          return
        }
        const next: string[] = []
        let lineTop: number | null = null
        let lineStart = 0
        for (const word of words) {
          const start = word.index ?? 0
          const end = start + word[0].length
          range.setStart(node, start)
          range.setEnd(node, end)
          const rect = range.getClientRects()[0]
          if (!rect) throw new Error('No line box')
          if (lineTop === null) {
            lineTop = rect.top
            lineStart = start
          } else if (Math.abs(rect.top - lineTop) > 1) {
            next.push(text.slice(lineStart, start).trim())
            lineTop = rect.top
            lineStart = start
          }
        }
        next.push(text.slice(lineStart).trim())
        const result = next.filter(Boolean)
        setLines((current) =>
          current.length === result.length && current.every((line, i) => line === result[i]) ? current : result,
        )
      } catch {
        // A browser without Range geometry, or a hidden <details> panel, still gets readable copy.
        setLines([text])
      }
    }

    split()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(split) : null
    observer?.observe(wrapper)
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(split).catch(() => {})
    }
    return () => {
      cancelled = true
      observer?.disconnect()
    }
  }, [text])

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
    <Tag ref={ref as never} id={id} className={`line-reveal line-reveal--auto ${className}`}>
      <span ref={measureRef} className="line-reveal__measure" aria-hidden="true">{text}</span>
      {lines.map((line, index) => (
        <Fragment key={`${index}-${line}`}>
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
