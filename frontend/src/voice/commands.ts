import type { Booking, Ticket } from '../types/api'

export type Command =
  | { kind: 'search'; from: string; to: string }
  | { kind: 'journeys' } | { kind: 'track' } | { kind: 'readTicket' } | { kind: 'departure' } | { kind: 'home' } | { kind: 'notifications' } | { kind: 'fastpass' }

export const EXAMPLES = [
  'Search trains from Chennai to Madurai', 'Show my upcoming journeys', 'Track my train', 'Read my ticket details', 'What is my departure time?',
]

const clean = (s: string) => s.toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim()

/** Understands a small set of English requests. It never books, pays, cancels or changes anything. */
export function parseCommand(text: string): Command | null {
  const t = clean(text)
  const search = t.match(/(?:search|find|show|look for)?\s*(?:for\s+)?trains?\s+from\s+(.+?)\s+to\s+(.+)$/)
  if (search) return { kind: 'search', from: search[1].trim(), to: search[2].trim() }
  if (/read.*ticket|ticket details/.test(t)) return { kind: 'readTicket' }
  if (/departure time|when does my train (leave|depart)|what time.*(leave|depart)/.test(t)) return { kind: 'departure' }
  if (/track/.test(t)) return { kind: 'track' }
  if (/journeys|bookings|trips/.test(t)) return { kind: 'journeys' }
  if (/notification/.test(t)) return { kind: 'notifications' }
  if (/fast ?pass/.test(t)) return { kind: 'fastpass' }
  if (/^(go )?(to )?home/.test(t)) return { kind: 'home' }
  return null
}

const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase())

export function describe(c: Command): string {
  switch (c.kind) {
    case 'search': return `Search trains from ${title(c.from)} to ${title(c.to)}`
    case 'journeys': return 'Show your journeys'
    case 'track': return 'Open train tracking'
    case 'readTicket': return 'Read your latest ticket aloud'
    case 'departure': return 'Tell you your departure time'
    case 'home': return 'Go to the home page'
    case 'notifications': return 'Open your notifications'
    case 'fastpass': return 'Open FastPass'
  }
}

const date = (iso: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T00:00:00`))
const gap = (s: string) => s.split('').join(' ')

/** Everything on a ticket, in plain sentences. Numbers are spaced out so they are read one by one. */
export function ticketSpeech(t: Ticket): string {
  const b = t.booking
  const parts = [`Ticket ${gap(t.ticketNumber.replace('RN-T-', ''))}.`, `Booking reference ${gap(b.reference.replace('RN-DEMO-', ''))}.`, `${b.title}.`]
  if (b.bookingType === 'RESERVED') parts.push(`Train ${b.trainNumber}, ${b.className}.`)
  parts.push(b.arrival ? `From ${b.departure.name}${b.departure.time ? `, leaving at ${b.departure.time}` : ''}, to ${b.arrival.name}${b.arrival.time ? `, arriving at ${b.arrival.time}` : ''}.` : `At ${b.departure.name}.`)
  parts.push(`${date(b.departure.date)}.`)
  b.passengers.forEach((p, i) => parts.push(`Passenger ${i + 1}: ${p.fullName}${p.seatNumber ? `, seat ${p.seatNumber}` : ''}.`))
  parts.push(`Status: ${t.validityLabel}.`)
  return parts.join(' ')
}

export function departureSpeech(b: Booking): string {
  if (!b.departure.time) return `Your ${b.title} is for ${date(b.departure.date)} at ${b.departure.name}.`
  return `Your train, ${b.trainName}, leaves ${b.departure.name} at ${b.departure.time} on ${date(b.departure.date)}.`
}
