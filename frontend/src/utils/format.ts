export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} minutes`
  return m === 0 ? `${h} hours` : `${h} hours ${m} minutes`
}

export const formatInr = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

/** Builds a local date from a year-month-day string, avoiding time zone shifts. */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Adds whole days to an ISO date without involving the browser's time zone. */
export function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDate(iso)
  d.setDate(d.getDate() + days)
  return toIsoDate(d)
}

const IST = 'Asia/Kolkata'

/** Today's date in India, which is the time zone railway timetables and the search API use. */
export function todayInIndia(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** The hour (0–23) in India, used to pick today or tomorrow for popular journeys. */
export function hourInIndia(now = new Date()): number {
  const value = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST, hour: '2-digit', hourCycle: 'h23',
  }).format(now)
  return Number(value) % 24
}

/**
 * Popular journey links default to a date that still has bookable services. After 18:00 IST
 * most same-day trains have already departed and the API hides them, so the links move to tomorrow.
 */
export function popularJourneyDate(now = new Date()): string {
  const today = todayInIndia(now)
  return hourInIndia(now) >= 18 ? addDaysIso(today, 1) : today
}

export const formatLongDate = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseIsoDate(iso))

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(parseIsoDate(iso))

export const stationLabel = (s: { code: string; name: string }) => `${s.name} (${s.code})`

export const TIME_WINDOWS: Record<string, { label: string; from: string; to: string }> = {
  morning: { label: 'Morning, 5 am to 12 noon', from: '05:00', to: '11:59' },
  afternoon: { label: 'Afternoon, 12 noon to 5 pm', from: '12:00', to: '16:59' },
  evening: { label: 'Evening, 5 pm to 10 pm', from: '17:00', to: '21:59' },
  night: { label: 'Night, 10 pm to 5 am', from: '22:00', to: '04:59' },
}

export const CLASS_OPTIONS = [
  { code: '2S', name: 'Second Sitting' }, { code: 'SL', name: 'Sleeper' }, { code: 'CC', name: 'AC Chair Car' },
  { code: '3A', name: 'AC 3 Tier' }, { code: '2A', name: 'AC 2 Tier' }, { code: '1A', name: 'AC First Class' },
]
