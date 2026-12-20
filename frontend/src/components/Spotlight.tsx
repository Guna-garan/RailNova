import { useEffect, useRef, useState, type CSSProperties } from 'react'

interface Props {
  className?: string
  size?: number
  springOptions?: { bounce?: number; duration?: number }
}

/**
 * A soft light that follows the pointer across its nearest positioned parent.
 * The colour comes from the caller, so it can match each surface instead of
 * looking like a grey smudge on a blue page.
 */
export function Spotlight({ className = '', size = 64, springOptions = {} }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const node = ref.current
    const parent = node?.parentElement
    if (!parent) return

    // The shared example takes over the parent; only do that when the parent
    // has not already opted into positioning and clipping.
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'

    const move = (event: PointerEvent) => {
      const rect = parent.getBoundingClientRect()
      setPosition({ x: event.clientX - rect.left, y: event.clientY - rect.top })
    }
    const enter = () => setActive(true)
    const leave = () => setActive(false)

    parent.addEventListener('pointermove', move)
    parent.addEventListener('pointerenter', enter)
    parent.addEventListener('pointerleave', leave)
    return () => {
      parent.removeEventListener('pointermove', move)
      parent.removeEventListener('pointerenter', enter)
      parent.removeEventListener('pointerleave', leave)
    }
  }, [])

  const duration = Math.max(0, (springOptions.duration ?? 0.1) * 1000)
  const easing = springOptions.bounce && springOptions.bounce > 0
    ? 'cubic-bezier(0.34, 1.2, 0.64, 1)'
    : 'ease-out'
  const style: CSSProperties = {
    width: size,
    height: size,
    left: position.x - size / 2,
    top: position.y - size / 2,
    transition: `left ${duration}ms ${easing}, top ${duration}ms ${easing}, opacity 300ms ease`,
  }

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 rounded-full blur-2xl ${active ? 'opacity-100' : 'opacity-0'} ${className}`}
      style={style}
    />
  )
}
