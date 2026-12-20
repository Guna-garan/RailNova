import { vi } from 'vitest'

type Handler = (url: URL, init?: RequestInit) => { status?: number; body: unknown }

/** Replaces fetch with a handler keyed by request path. Unhandled paths fail the test loudly. */
export function mockApi(handlers: Record<string, Handler>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const h = handlers[url.pathname]
    if (!h) throw new Error(`Unmocked request: ${url.pathname}`)
    const { status = 200, body } = h(url, init)
    if (status === 204) return new Response(null, { status })
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

export const MDU = { code: 'MDU', name: 'Madurai Junction', state: 'Tamil Nadu' }
export const MS = { code: 'MS', name: 'Chennai Egmore', state: 'Tamil Nadu' }

export const searchBody = {
  journeyDate: '2030-01-15', from: 'MS', fromName: 'Chennai Egmore', to: 'MDU', toName: 'Madurai Junction',
  total: 1, page: 0, size: 20, dataSource: 'Prototype timetable. Sample data, not official railway information.',
  results: [{
    trainId: '11111111-1111-1111-1111-111111111111', number: 'RN001', name: 'Chennai Madurai Day Express', trainType: 'Express',
    scheduleId: '22222222-2222-2222-2222-222222222222',
    departure: { code: 'MS', name: 'Chennai Egmore', time: '06:10', dayOffset: 0 },
    arrival: { code: 'MDU', name: 'Madurai Junction', time: '13:40', dayOffset: 0 },
    departureDate: '2030-01-15', arrivalDate: '2030-01-15', durationMinutes: 450, distanceKm: 497,
    classes: [
      { code: '2S', name: 'Second Sitting', availableSeats: 135, availability: 'Seats available', estimatedFare: 164 },
      { code: 'CC', name: 'AC Chair Car', availableSeats: 12, availability: 'Few seats left', estimatedFare: 537 },
      { code: 'SL', name: 'Sleeper', availableSeats: 0, availability: 'Sold out', estimatedFare: 244 },
    ],
  }],
}

export const HOLD_ID = '44444444-4444-4444-4444-444444444444'
export const BOOKING_ID = '55555555-5555-5555-5555-555555555555'

export const holdBody = () => ({
  id: HOLD_ID, status: 'ACTIVE', expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(), seatCount: 1,
  scheduleId: '22222222-2222-2222-2222-222222222222', trainNumber: 'RN001', trainName: 'Chennai Madurai Day Express',
  travelClass: 'SL', className: 'Sleeper',
  departure: { code: 'MS', name: 'Chennai Egmore', time: '06:10', date: '2030-01-15' },
  arrival: { code: 'MDU', name: 'Madurai Junction', time: '13:40', date: '2030-01-15' },
  fare: { baseFare: 224, reservationFee: 20, tatkalCharge: 0, total: 244, passengers: 1, perPassenger: 244 },
  dataSource: 'Prototype timetable. Sample data, not official railway information.',
})

export const bookingBody = (status = 'PAYMENT_PENDING', label = 'Awaiting payment') => ({
  id: BOOKING_ID, reference: 'RN-DEMO-ABCD2345', bookingType: 'RESERVED', title: 'Chennai Madurai Day Express', quantity: 1, status, statusLabel: label, mode: 'PROTOTYPE',
  modeLabel: 'Prototype booking. Not an official railway ticket.',
  paymentDeadline: new Date(Date.now() + 9 * 60_000).toISOString(),
  trainNumber: 'RN001', trainName: 'Chennai Madurai Day Express', classCode: 'SL', className: 'Sleeper',
  departure: { code: 'MS', name: 'Chennai Egmore', time: '06:10', date: '2030-01-15' },
  arrival: { code: 'MDU', name: 'Madurai Junction', time: '13:40', date: '2030-01-15' },
  fare: { baseFare: 224, reservationFee: 20, tatkalCharge: 0, total: 244, passengers: 1, perPassenger: 244 },
  passengers: [{ fullName: 'Asha Raman', age: 34, gender: 'F', berthPreference: 'LOWER', seatStatus: 'PENDING' }],
  createdAt: new Date().toISOString(),
})

export const PAYMENT_ID = '66666666-6666-6666-6666-666666666666'

export const paymentBody = (status = 'PENDING', label = 'Being verified', message = 'Your payment is being verified. Please do not make another payment.') => ({
  id: PAYMENT_ID, bookingId: BOOKING_ID, status, statusLabel: label, message, amount: 244, currency: 'INR', mode: 'SANDBOX',
  modeLabel: 'Sandbox payment. No real money is used.', providerReference: 'sbx_abc123', bookingStatus: 'PAYMENT_PENDING', createdAt: new Date().toISOString(),
})

export const ticketBody = () => ({
  ticketNumber: 'RN-T-K7M2P9QX4D', qrPayload: 'RN1.RN-T-K7M2P9QX4D.1893456000.0123456789abcdef0123',
  qrDescription: 'QR code for ticket RN-T-K7M2P9QX4D. Station staff can scan it. Every detail in it is also written out in words on this page.',
  validFrom: new Date().toISOString(), validUntil: new Date(Date.now() + 86_400_000).toISOString(), validity: 'VALID', validityLabel: 'Valid',
  issuedAt: new Date().toISOString(),
  booking: { ...bookingBody('CONFIRMED', 'Confirmed'), passengers: [{ fullName: 'Asha Raman', age: 34, gender: 'F', berthPreference: 'LOWER', seatStatus: 'ALLOCATED', seatNumber: 7 }] },
})

export const quoteBody = (title = 'Unreserved ticket', total = 198) => ({
  title, fare: { baseFare: total, reservationFee: 0, tatkalCharge: 0, total, passengers: 2, perPassenger: total / 2 },
  validity: 'Valid for 24 hours from payment.',
  rules: ['Valid for 24 hours from the time your payment is confirmed.', 'Unreserved tickets cannot be cancelled or refunded in this prototype.'],
  dataSource: 'Prototype fare rules. Not official railway fares.',
})

export const TRAIN_ID = '77777777-7777-7777-7777-777777777777'
export const PLAN_ID = '88888888-8888-8888-8888-888888888888'

const stop = (code: string, name: string, state: string, label: string, lat: number, lon: number, delay = 0) => ({
  code, name, state, stateLabel: label, delayMinutes: delay, latitude: lat, longitude: lon,
  estimatedArrival: '2030-01-15T04:40:00Z', estimatedDeparture: '2030-01-15T04:45:00Z',
})

export const trackingBody = () => ({
  trainId: TRAIN_ID, trainNumber: 'RN001', trainName: 'Chennai Madurai Day Express', scheduleId: 's1', runDate: '2030-01-15',
  mode: 'SIMULATED', modeLabel: 'Simulation Mode - Not Live Railway Data', dataSource: 'Simulated from the prototype timetable. Not live railway data.',
  status: 'RUNNING', statusLabel: 'Running',
  description: 'Chennai Madurai Day Express is between Villupuram Junction and Tiruchirappalli Junction, running 5 minutes late. Last station: Villupuram Junction. Next station: Tiruchirappalli Junction, expected at 10:50.',
  lastStation: stop('VM', 'Villupuram Junction', 'PASSED', 'Passed', 11.9, 79.5, 3), nextStation: stop('TPJ', 'Tiruchirappalli Junction', 'UPCOMING', 'Coming up', 10.8, 78.7, 5),
  atStation: false, delayMinutes: 5, position: { latitude: 11.4, longitude: 79.1 }, progressPercent: 42.5,
  stops: [stop('MS', 'Chennai Egmore', 'PASSED', 'Passed', 13.07, 80.26), stop('VM', 'Villupuram Junction', 'PASSED', 'Passed', 11.9, 79.5, 3),
          stop('TPJ', 'Tiruchirappalli Junction', 'UPCOMING', 'Coming up', 10.8, 78.7, 5), stop('MDU', 'Madurai Junction', 'UPCOMING', 'Coming up', 9.9, 78.1, 5)],
  lastUpdated: new Date().toISOString(),
})

export const planBody = (status: 'WAITING' | 'OPEN' | 'CLOSED' = 'WAITING') => ({
  id: PLAN_ID, scheduleId: '22222222-2222-2222-2222-222222222222', trainNumber: 'RN001', trainName: 'Chennai Madurai Day Express',
  classCode: 'SL', className: 'Sleeper',
  departure: { code: 'MS', name: 'Chennai Egmore', time: '06:10', date: '2030-01-15' }, arrival: { code: 'MDU', name: 'Madurai Junction', time: '13:40', date: '2030-01-15' },
  quota: 'TATKAL', passengers: [{ fullName: 'Asha Raman', age: 34, gender: 'F', berthPreference: 'LOWER' }], paymentReady: true,
  estimate: { baseFare: 224, reservationFee: 20, tatkalCharge: 34, total: 278, passengers: 1, perPassenger: 278 },
  opensAt: new Date(Date.now() + (status === 'WAITING' ? 2 * 86_400_000 : -3600_000)).toISOString(), serverNow: new Date().toISOString(),
  status, availableSeats: 10,
  checklist: [{ label: 'Train, class and stations chosen', done: true }, { label: 'Passenger details added (1)', done: true },
              { label: 'Payment method ready (sandbox)', done: true }, { label: 'Booking has opened', done: status === 'OPEN' }],
  note: 'FastPass helps you prepare. You still confirm your password, review every detail and pay yourself. It does not skip queues, checks or railway rules.',
})
