export interface User {
  id: string
  email: string
  fullName: string
  phone?: string
  emailVerified: boolean
  roles: string[]
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: User
}

export interface AccessibilityPrefs {
  screenReaderMode: boolean
  voiceGuidance: boolean
  textToSpeech: boolean
  highContrast: boolean
  largeText: boolean
  reducedMotion: boolean
  language: 'en' | 'ta' | 'hi'
  speechRate: number
}

export interface Station { code: string; name: string; state?: string }

export interface StopInfo { code: string; name: string; time: string; dayOffset: number }

export interface ClassOption {
  code: string
  name: string
  availableSeats: number
  availability: string
  estimatedFare: number
}

export interface TrainResult {
  trainId: string
  number: string
  name: string
  trainType?: string
  scheduleId: string
  departure: StopInfo
  arrival: StopInfo
  departureDate: string
  arrivalDate: string
  durationMinutes: number
  distanceKm: number
  classes: ClassOption[]
}

export interface SearchResponse {
  journeyDate: string
  from: string
  fromName: string
  to: string
  toName: string
  total: number
  page: number
  size: number
  results: TrainResult[]
  dataSource: string
}

export interface TrainStop {
  order: number
  code: string
  name: string
  arrival?: string
  departure?: string
  dayOffset: number
  distanceKm: number
}

export interface TrainDetail {
  id: string
  number: string
  name: string
  trainType?: string
  stops: TrainStop[]
  classes: { code: string; name: string; seats: number }[]
  dataSource: string
}

export interface TrainSchedule {
  trainId: string
  number: string
  name: string
  stops: TrainStop[]
  upcoming: { date: string; status: string }[]
  dataSource: string
}

export interface Fare { baseFare: number; reservationFee: number; tatkalCharge: number; total: number; passengers: number; perPassenger: number }
export interface StopRef { code: string; name: string; time?: string; date: string }

export interface Hold {
  id: string
  status: string
  expiresAt: string
  seatCount: number
  scheduleId: string
  trainNumber: string
  trainName: string
  travelClass: string
  className: string
  departure: StopRef
  arrival: StopRef
  fare: Fare
  dataSource: string
}

export interface PassengerInput { fullName: string; age: number; gender: string; berthPreference: string }
export interface PassengerView extends PassengerInput { seatStatus: string; seatNumber?: number }

export type BookingType = 'RESERVED' | 'UNRESERVED' | 'PLATFORM'

export interface Booking {
  id: string
  reference: string
  bookingType: BookingType
  title: string
  status: string
  statusLabel: string
  mode: string
  modeLabel: string
  paymentDeadline?: string
  trainNumber?: string
  trainName?: string
  classCode?: string
  className?: string
  departure: StopRef
  arrival?: StopRef
  quantity: number
  category?: string
  journeyKind?: string
  fare: Fare
  passengers: PassengerView[]
  refundIfCancelled?: number
  createdAt: string
}

export interface BookingSummary {
  id: string
  reference: string
  bookingType: BookingType
  title: string
  status: string
  statusLabel: string
  trainNumber?: string
  trainName?: string
  fromName: string
  toName?: string
  journeyDate: string
  departureTime?: string
  passengers: number
  total: number
  paymentDeadline?: string
}

export interface PageOf<T> { items: T[]; page: number; size: number; total: number }

/** What the results page already knows about the chosen train, passed along so the booking page can show it at once. */
export interface BookSummary {
  trainName: string
  number: string
  depName: string
  depTime: string
  arrName: string
  arrTime: string
  className: string
  date: string
}

export interface Quote { title: string; fare: Fare; validity: string; rules: string[]; dataSource: string }

export interface Payment {
  id: string
  bookingId: string
  status: string
  statusLabel: string
  message: string
  amount: number
  currency: string
  mode: string
  modeLabel: string
  providerReference: string
  bookingStatus: string
  createdAt: string
}

export interface Ticket {
  ticketNumber: string
  qrPayload: string
  qrDescription: string
  validFrom: string
  validUntil: string
  validity: 'VALID' | 'EXPIRED' | 'NOT_YET'
  validityLabel: string
  issuedAt: string
  booking: Booking
}

export interface TrackStop {
  code: string
  name: string
  state: 'PASSED' | 'CURRENT' | 'UPCOMING'
  stateLabel: string
  scheduledArrival?: string
  estimatedArrival?: string
  scheduledDeparture?: string
  estimatedDeparture?: string
  delayMinutes: number
  latitude: number
  longitude: number
}

export interface Tracking {
  trainId: string
  trainNumber: string
  trainName: string
  scheduleId: string
  runDate: string
  mode: 'SIMULATED' | 'OFFICIAL'
  modeLabel: string
  dataSource: string
  status: 'NOT_STARTED' | 'RUNNING' | 'COMPLETED'
  statusLabel: string
  description: string
  lastStation?: TrackStop
  nextStation?: TrackStop
  atStation: boolean
  delayMinutes: number
  position: { latitude: number; longitude: number }
  progressPercent: number
  stops: TrackStop[]
  lastUpdated: string
}

export interface TrainLookup { id: string; number: string; name: string }

/** A train currently moving on the network, used by the live board. */
export interface LiveTrain {
  trainId: string
  trainNumber: string
  trainName: string
  runDate: string
  status: 'NOT_STARTED' | 'RUNNING' | 'COMPLETED'
  statusLabel: string
  fromName: string
  toName: string
  lastStation?: string
  nextStation?: string
  atStation: boolean
  nextArrival?: string
  delayMinutes: number
  progressPercent: number
  latitude: number
  longitude: number
  updatedAt: string
}

export interface LiveBoard {
  generatedAt: string
  mode: 'SIMULATED' | 'OFFICIAL' | 'MIXED'
  modeLabel: string
  dataSource: string
  trainsRunning: number
  trains: LiveTrain[]
}

export interface FastPassPlan {
  id: string
  scheduleId: string
  trainNumber: string
  trainName: string
  classCode: string
  className: string
  departure: StopRef
  arrival: StopRef
  quota: string
  passengers: PassengerInput[]
  paymentReady: boolean
  estimate: Fare
  opensAt: string
  serverNow: string
  status: 'WAITING' | 'OPEN' | 'CLOSED'
  availableSeats: number
  checklist: { label: string; done: boolean }[]
  note: string
}

export interface AppNotification { id: string; type: string; title: string; body: string; read: boolean; createdAt: string }
