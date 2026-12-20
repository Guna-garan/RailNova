import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  name: string
  error?: string
  hint?: string
  action?: ReactNode
}

export const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, name, error, hint, action, id, ...rest },
  ref,
) {
  const inputId = id ?? name
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-base font-medium text-ink">{label}</label>
      {hint && <p id={hintId} className="mb-2 text-sm text-muted">{hint}</p>}
      <div className="flex gap-2">
        <input
          ref={ref}
          id={inputId}
          name={name}
          className="field flex-1"
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
          {...rest}
        />
        {action}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-sm font-medium text-danger">
          <span className="sr-only">Error: </span>{error}
        </p>
      )}
    </div>
  )
})
