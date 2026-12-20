import type { AppNotification, PageOf } from '../types/api'
import { api, get, post } from './api'

export const listNotifications = () => get<PageOf<AppNotification>>('/api/v1/notifications?size=50')
export const unreadCount = () => get<{ unread: number }>('/api/v1/notifications/count')
export const markRead = (id: string) => post<void>(`/api/v1/notifications/${id}/read`)
export const markAllRead = () => api<void>('/api/v1/notifications/read-all', { method: 'POST' })
