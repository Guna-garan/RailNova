import type { Payment, Ticket } from '../types/api'
import { api, get, post } from './api'

export const createPayment = (bookingId: string, key: string) =>
  api<Payment>('/api/v1/payments', { method: 'POST', body: JSON.stringify({ bookingId }), headers: { 'Idempotency-Key': key } })

export const getPayment = (id: string) => get<Payment>(`/api/v1/payments/${id}`)
export const latestPayment = (bookingId: string) => get<Payment>(`/api/v1/payments/by-booking/${bookingId}`)
export const verifyPayment = (id: string) => post<Payment>(`/api/v1/payments/${id}/verify`)
export const sandboxComplete = (id: string, outcome: 'SUCCESS' | 'FAILURE' | 'NO_CALLBACK') =>
  post<Payment>(`/api/v1/payments/${id}/sandbox-complete`, { outcome })
export const getTicket = (bookingId: string) => get<Ticket>(`/api/v1/tickets/${bookingId}`)
