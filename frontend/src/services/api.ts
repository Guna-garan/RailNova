import { loadCache, saveCache } from '../offline/cache'
import { useOffline } from '../offline/status'
import type { AuthResponse } from '../types/api'

export class ApiError extends Error {
  status: number
  code: string
  fieldErrors?: Record<string, string>
  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

const BASE = import.meta.env.VITE_API_URL ?? ''
let accessToken: string | null = null
let refreshing: Promise<AuthResponse | null> | null = null

export const setAccessToken = (t: string | null) => { accessToken = t }

// What may be saved for offline use. Public information is shared; personal information is saved per signed-in person.
const PUBLIC_PREFIXES = ['/api/v1/trains/', '/api/v1/stations/', '/api/v1/tracking/']
const PRIVATE_PREFIXES = ['/api/v1/reservations', '/api/v1/tickets/', '/api/v1/users/me', '/api/v1/fastpass', '/api/v1/notifications', '/api/v1/payments/by-booking']
let cacheScope: string | null = null
export const setCacheScope = (userId: string | null) => { cacheScope = userId }

function cacheKey(path: string): string | null {
  if (PUBLIC_PREFIXES.some((p) => path.startsWith(p))) return `pub:${path}`
  if (cacheScope && PRIVATE_PREFIXES.some((p) => path.startsWith(p))) return `u:${cacheScope}:${path}`
  return null
}

let lastRefreshOffline = false
/** True when the last attempt to renew the session failed because there was no connection, not because the session ended. */
export const refreshFailedOffline = () => lastRefreshOffline

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  try {
    return await fetch(BASE + path, { ...init, headers, credentials: 'include' })
  } catch {
    throw new ApiError(0, 'NETWORK', 'We could not reach RailNova. Check your connection and try again.')
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const fallback =
      res.status === 502 || res.status === 503 || res.status === 504
        ? 'The RailNova server is temporarily unavailable. Please try again in a moment.'
        : 'Something went wrong. Please try again.'
    throw new ApiError(res.status, data?.code ?? (res.status >= 502 && res.status <= 504 ? 'SERVICE_UNAVAILABLE' : 'ERROR'), data?.message ?? fallback, data?.fieldErrors)
  }
  return data as T
}

/** Exchanges the HttpOnly refresh cookie for a new access token. Shared by concurrent callers. */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= (async () => {
    lastRefreshOffline = false
    try {
      const res = await raw('/api/v1/auth/refresh', { method: 'POST' })
      if (!res.ok) { setAccessToken(null); return null }
      const body = (await res.json()) as AuthResponse
      setAccessToken(body.accessToken)
      return body
    } catch (e) {
      lastRefreshOffline = e instanceof ApiError && e.status === 0
      return null
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isGet = !init.method || init.method === 'GET'
  const key = isGet ? cacheKey(path) : null
  try {
    let res = await raw(path, init)
    const isAuthCall = path.startsWith('/api/v1/auth/')
    if (res.status === 401 && !isAuthCall) {
      const renewed = await refreshSession()
      if (renewed) res = await raw(path, init)
    }
    const data = await parse<T>(res)
    if (key) { void saveCache(key, data); useOffline.getState().fresh() }
    return data
  } catch (e) {
    // No connection: show what was last saved, clearly marked as saved. Anything that changes data never comes from the saved copy.
    if (key && e instanceof ApiError && e.status === 0) {
      const saved = await loadCache(key)
      if (saved) { useOffline.getState().servedFromCache(saved.savedAt); return saved.data as T }
    }
    throw e
  }
}

export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
export const put = <T>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body: JSON.stringify(body) })
export const get = <T>(path: string) => api<T>(path)
