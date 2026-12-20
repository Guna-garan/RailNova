import type { PageOf } from '../types/api'
import { api, get } from './api'

export interface UserRow { id: string; email: string; fullName: string; enabled: boolean; emailVerified: boolean; roles: string; createdAt: string }
export interface BookingRow { id: string; reference: string; type: string; status: string; userEmail: string; total: number; journeyDate: string; createdAt: string }
export interface PaymentRow { id: string; bookingId: string; bookingReference: string; status: string; amount: number; provider: string; mode: string; createdAt: string }
export interface AuditRow { id: number; at: string; actor?: string; action: string; entityType?: string; entityId?: string; ip?: string }
export interface TrainRow { id: string; number: string; name: string; type?: string; active: boolean }
export interface StationRow { code: string; name: string; state?: string; latitude?: number; longitude?: number }
export interface FareRow { key: string; value: number; description: string }

const put = (path: string, body: unknown) => api<void>(path, { method: 'PUT', body: JSON.stringify(body) })

export const overview = () => get<Record<string, unknown>>('/api/v1/admin/overview')
export const health = () => get<Record<string, unknown>>('/api/v1/admin/health')
export const users = (q: string, page: number) => get<PageOf<UserRow>>(`/api/v1/admin/users?q=${encodeURIComponent(q)}&page=${page}`)
export const bookings = (status: string, page: number) => get<PageOf<BookingRow>>(`/api/v1/admin/bookings?status=${status}&page=${page}`)
export const payments = (status: string, page: number) => get<PageOf<PaymentRow>>(`/api/v1/admin/payments?status=${status}&page=${page}`)
export const audit = (page: number) => get<PageOf<AuditRow>>(`/api/v1/admin/audit?page=${page}`)
export const trains = () => get<TrainRow[]>('/api/v1/admin/trains')
export const stations = () => get<StationRow[]>('/api/v1/admin/stations')
export const fares = () => get<FareRow[]>('/api/v1/admin/fares')

export const setUserEnabled = (id: string, enabled: boolean) => put(`/api/v1/admin/users/${id}/enabled`, { enabled })
export const setUserRoles = (id: string, roles: string[]) => put(`/api/v1/admin/users/${id}/roles`, { roles })
export const setTrainActive = (id: string, active: boolean) => put(`/api/v1/admin/trains/${id}/active`, { active })
export const cancelRun = (id: string, date: string) => api<{ bookingsAffected: number }>(`/api/v1/admin/trains/${id}/cancel-run`, { method: 'POST', body: JSON.stringify({ date }) })
export const saveStation = (s: { code: string; name: string; state?: string; latitude?: number; longitude?: number }) => put('/api/v1/admin/stations', s)
export const setFare = (key: string, value: number) => put(`/api/v1/admin/fares/${key}`, { value })
