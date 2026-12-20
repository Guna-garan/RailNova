import { statusLabel, useT } from '../i18n/useT'

const TONES: Record<string, string> = {
  CONFIRMED: 'border-ok text-ok',
  PAYMENT_PENDING: 'border-warn text-warn',
  PENDING: 'border-warn text-warn',
  WAITLISTED: 'border-warn text-warn',
  REFUND_PENDING: 'border-warn text-warn',
  FAILED: 'border-danger text-danger',
  CANCELLED: 'border-line text-muted',
}

/** Status is always shown as words; colour only adds emphasis. */
export function StatusBadge({ status, label }: { status: string; label: string }) {
  const t = useT()
  return (
    <span className={`inline-flex min-h-[36px] items-center rounded-full border-2 px-4 text-sm font-semibold ${TONES[status] ?? 'border-line text-ink'}`}>
      <span className="sr-only">Booking status: </span>{statusLabel(t, status, label)}
    </span>
  )
}
