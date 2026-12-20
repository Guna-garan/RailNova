import { api, post } from './api'

export const forgotPassword = (email: string) =>
  api<{ message: string }>('/api/v1/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
export const resetPassword = (token: string, newPassword: string) => post<void>('/api/v1/auth/reset-password', { token, newPassword })
export const verifyEmail = (token: string) => post<void>('/api/v1/auth/verify-email', { token })
export const resendVerification = () => post<void>('/api/v1/auth/resend-verification')
