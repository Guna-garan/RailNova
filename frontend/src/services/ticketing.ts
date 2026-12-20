import type { Booking, Quote } from '../types/api'
import { api, post } from './api'

export interface UnreservedBody { from: string; to: string; journeyKind: 'SINGLE' | 'RETURN'; category: 'ORDINARY' | 'EXPRESS'; passengers: number }
export interface PlatformBody { station: string; tickets: number }

export const quoteUnreserved = (b: UnreservedBody) => post<Quote>('/api/v1/unreserved/quote', b)
export const quotePlatform = (b: PlatformBody) => post<Quote>('/api/v1/platform/quote', b)
export const createUnreserved = (b: UnreservedBody, key: string) =>
  api<Booking>('/api/v1/unreserved/bookings', { method: 'POST', body: JSON.stringify(b), headers: { 'Idempotency-Key': key } })
export const createPlatform = (b: PlatformBody, key: string) =>
  api<Booking>('/api/v1/platform/bookings', { method: 'POST', body: JSON.stringify(b), headers: { 'Idempotency-Key': key } })
