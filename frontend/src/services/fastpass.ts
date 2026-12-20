import type { FastPassPlan, PassengerInput } from '../types/api'
import { api, get } from './api'

export interface PlanBody { scheduleId: string; travelClass: string; from: string; to: string; passengers: PassengerInput[]; paymentReady: boolean }

export const listPlans = () => get<FastPassPlan[]>('/api/v1/fastpass')
export const getPlan = (id: string) => get<FastPassPlan>(`/api/v1/fastpass/${id}`)
export const createPlan = (b: PlanBody) => api<FastPassPlan>('/api/v1/fastpass', { method: 'POST', body: JSON.stringify(b) })
export const deletePlan = (id: string) => api<void>(`/api/v1/fastpass/${id}`, { method: 'DELETE' })
export const reverify = (password: string) =>
  api<{ reverifyToken: string; expiresIn: number }>('/api/v1/auth/reverify', { method: 'POST', body: JSON.stringify({ password }) })
