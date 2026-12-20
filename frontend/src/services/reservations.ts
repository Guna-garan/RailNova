import type { Booking, BookingSummary, Hold, PageOf, PassengerInput } from '../types/api'
import { api, get, post } from './api'

const keyed = (key: string) => ({ 'Idempotency-Key': key })

export interface HoldRequest { scheduleId: string; travelClass: string; seatCount: number; from: string; to: string; quota?: 'TATKAL'; reverifyToken?: string }

export const createHold = (body: HoldRequest, key: string) =>
  api<Hold>('/api/v1/reservations/holds', { method: 'POST', body: JSON.stringify(body), headers: keyed(key) })

export const releaseHold = (id: string) => post<void>(`/api/v1/reservations/holds/${id}/release`)

export const createBooking = (holdId: string, passengers: PassengerInput[], key: string) =>
  api<Booking>('/api/v1/reservations', { method: 'POST', body: JSON.stringify({ holdId, passengers }), headers: keyed(key) })

export const listBookings = () => get<PageOf<BookingSummary>>('/api/v1/reservations?size=20')
export const getBooking = (id: string) => get<Booking>(`/api/v1/reservations/${id}`)
export const cancelBooking = (id: string) => post<Booking>(`/api/v1/reservations/${id}/cancel`)
