import { useEffect, useRef, useState } from 'react'
import { announce } from './Announcer'

function words(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds)
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const part = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
  if (d > 0) return `${part(d, 'day')} ${part(h, 'hour')}`
  if (h > 0) return `${part(h, 'hour')} ${part(m, 'minute')}`
  if (m > 0) return `${part(m, 'minute')} ${part(sec, 'second')}`
  return part(sec, 'second')
}

const MILESTONES: [number, string][] = [
  [3600, 'Booking opens in 1 hour.'], [600, 'Booking opens in 10 minutes.'], [300, 'Booking opens in 5 minutes.'],
  [60, 'Booking opens in 1 minute.'], [30, 'Booking opens in 30 seconds.'], [10, 'Booking opens in 10 seconds.'],
]

/**
 * Counts down to the opening time using the server's clock (so a wrong clock on this device does not matter).
 * The ticking text is hidden from screen readers; they hear only a few key moments.
 */
export function Countdown({ opensAt, serverNow, onOpen }: { opensAt: string; serverNow: string; onOpen: () => void }) {
  const offset = useRef(Date.parse(serverNow) - Date.now())
  const told = useRef(new Set<number>())
  const remaining = () => Math.ceil((Date.parse(opensAt) - (Date.now() + offset.current)) / 1000)
  const [secs, setSecs] = useState(remaining)

  useEffect(() => {
    offset.current = Date.parse(serverNow) - Date.now()
    const t = setInterval(() => {
      const r = remaining()
      setSecs(r)
      for (const [mark, text] of MILESTONES) if (r <= mark && r > mark - 2 && !told.current.has(mark)) { told.current.add(mark); announce(text) }
      if (r <= 0) { clearInterval(t); announce('Tatkal booking is now open for this train.', 'assertive'); onOpen() }
    }, 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opensAt, serverNow])

  if (secs <= 0) return <p className="text-lg font-semibold text-ok">Booking is open now.</p>
  return (
    <p className="text-lg">
      <span aria-hidden="true" className="font-extrabold">Booking opens in {words(secs)}</span>
      <span className="sr-only">Booking opens in about {words(Math.ceil(secs / 60) * 60)}.</span>
    </p>
  )
}
