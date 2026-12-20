import { useEffect, useRef, useState } from 'react'
import { announce } from './Announcer'

const left = (iso: string) => Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000))
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Shows how long the seats stay held. The ticking clock is hidden from screen readers;
 * instead they are told at a few key moments, so the countdown never interrupts form filling.
 */
export function HoldTimer({ expiresAt, onExpired }: { expiresAt: string; onExpired: () => void }) {
  const [secs, setSecs] = useState(() => left(expiresAt))
  const told = useRef(new Set<number>())

  useEffect(() => {
    const t = setInterval(() => {
      const s = left(expiresAt)
      setSecs(s)
      if (s === 120 && !told.current.has(120)) { told.current.add(120); announce('Your seats are held for 2 more minutes.') }
      if (s === 60 && !told.current.has(60)) { told.current.add(60); announce('Your seats are held for 1 more minute.', 'assertive') }
      if (s === 30 && !told.current.has(30)) { told.current.add(30); announce('Your seats are held for 30 more seconds.', 'assertive') }
      if (s === 0) { clearInterval(t); announce('Your seats are no longer held. Please search again.', 'assertive'); onExpired() }
    }, 1000)
    return () => clearInterval(t)
  }, [expiresAt, onExpired])

  return (
    <p className="chip" data-testid="hold-timer">
      <span aria-hidden="true">Seats held for {clock(secs)}</span>
      <span className="sr-only">Your seats are held for about {Math.ceil(secs / 60)} more {Math.ceil(secs / 60) === 1 ? 'minute' : 'minutes'}.</span>
    </p>
  )
}
