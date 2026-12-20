/**
 * From Uiverse.io by nathAd17 - https://uiverse.io/nathAd17/heavy-warthog-57
 * MIT License, Copyright (c) nathAd17 (nathan ady)
 *
 * Adapted to RailNova's design tokens: the sweeping fill and arrow follow the
 * blue brand palette, so the same button works in the light and dark themes.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Size = 'sm' | 'md' | 'lg'

interface Props {
  children: ReactNode
  /** Renders a router link instead of a button when set. */
  to?: string
  type?: 'button' | 'submit'
  size?: Size
  className?: string
  disabled?: boolean
  onClick?: () => void
  'aria-label'?: string
}

const SIZES: Record<Size, string> = {
  sm: 'min-h-[40px] gap-2 px-4 py-1.5 text-sm',
  md: 'min-h-[48px] gap-2.5 px-5 py-2 text-base',
  lg: 'min-h-[54px] gap-3 px-6 py-2.5 text-lg',
}

const ARROW_SIZES: Record<Size, string> = {
  sm: 'h-6 w-6 p-1',
  md: 'h-7 w-7 p-1.5',
  lg: 'h-8 w-8 p-2',
}

/**
 * The Uiverse "heavy warthog" button: a light pill whose brand-coloured disc
 * sweeps in from the left while the arrow rotates a quarter turn.
 */
export function UiverseButton({
  children,
  to,
  type = 'button',
  size = 'md',
  className = '',
  disabled = false,
  onClick,
  'aria-label': ariaLabel,
}: Props) {
  const classes = [
    'group relative isolate z-10 inline-flex items-center justify-center overflow-hidden rounded-full border-2 border-line bg-surface font-semibold text-ink shadow-xl backdrop-blur-md',
    'transition-[color,border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-brand hover:text-on-brand',
    'before:absolute before:-left-full before:-z-10 before:aspect-square before:w-full before:rounded-full before:bg-brand before:transition-all before:duration-700 before:content-[\'\']',
    'before:hover:left-0 before:hover:scale-150 before:hover:duration-700',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    disabled ? 'cursor-not-allowed opacity-60' : '',
    SIZES[size],
    className,
  ].join(' ')

  const content = (
    <>
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
      <svg
        viewBox="0 0 16 19"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        className={`relative z-10 shrink-0 rotate-45 rounded-full border border-ink/30 bg-surface text-ink transition-transform duration-300 ease-linear group-hover:rotate-90 group-hover:border-transparent ${ARROW_SIZES[size]}`}
      >
        <path
          d="M7 18C7 18.5523 7.44772 19 8 19C8.55228 19 9 18.5523 9 18H7ZM8.70711 0.292893C8.31658 -0.0976311 7.68342 -0.0976311 7.29289 0.292893L0.928932 6.65685C0.538408 7.04738 0.538408 7.68054 0.928932 8.07107C1.31946 8.46159 1.95262 8.46159 2.34315 8.07107L8 2.41421L13.6569 8.07107C14.0474 8.46159 14.6805 8.46159 15.0711 8.07107C15.4616 7.68054 15.4616 7.04738 15.0711 6.65685L8.70711 0.292893ZM9 18L9 1H7L7 18H9Z"
          fill="currentColor"
        />
      </svg>
    </>
  )

  if (to) {
    return (
      <Link to={to} className={classes} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </Link>
    )
  }

  return (
    <button type={type} className={classes} disabled={disabled} onClick={onClick} aria-label={ariaLabel}>
      {content}
    </button>
  )
}
