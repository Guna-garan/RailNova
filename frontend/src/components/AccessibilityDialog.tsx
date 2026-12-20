import { useEffect, useRef } from 'react'
import { useT } from '../i18n/useT'
import { AccessibilitySettings } from './AccessibilitySettings'

interface Props { open: boolean; onClose: () => void }

/** Native modal dialog: focus is trapped inside, Escape closes it, and focus returns to the button that opened it. */
export function AccessibilityDialog({ open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const t = useT()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal?.()
      // Land on the dialog heading, not on Close, so the first thing read is what this is.
      heading.current?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="a11y-dialog-title"
      aria-describedby="a11y-dialog-lead"
      onClose={onClose}
      onClick={(e) => {
        const d = ref.current
        if (!d || e.target !== d) return
        const box = d.getBoundingClientRect()
        const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom
        if (outside) onClose()
      }}
      className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-line bg-surface p-6 text-ink backdrop:bg-black/60"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="a11y-dialog-title" ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{t('a11y.title')}</h2>
        <button type="button" className="btn btn-secondary px-5" onClick={onClose}>{t('a11y.close')}</button>
      </div>
      <p id="a11y-dialog-lead" className="mb-4 mt-2 text-muted">{t('a11y.lead')}</p>
      <AccessibilitySettings />
    </dialog>
  )
}
