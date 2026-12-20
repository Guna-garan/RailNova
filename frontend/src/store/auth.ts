import { create } from 'zustand'
import { post, put, refreshFailedOffline, refreshSession, setAccessToken, setCacheScope } from '../services/api'
import { clearCache, loadCache, saveCache } from '../offline/cache'
import type { AuthResponse, User } from '../types/api'

interface AuthState {
  user: User | null
  status: 'loading' | 'signedIn' | 'signedOut'
  restore: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (fullName: string, phone: string) => Promise<void>
}

export const useAuth = create<AuthState>((set, getState) => ({
  user: null,
  status: 'loading',

  async restore() {
    const session = await refreshSession()
    if (session) {
      setCacheScope(session.user.id); void saveCache('session:user', session.user)
      set({ user: session.user, status: 'signedIn' })
      return
    }
    // Offline at start-up: stay signed in on this device, so saved tickets can be shown. Nothing can be changed until the connection returns.
    if (refreshFailedOffline()) {
      const saved = await loadCache('session:user')
      if (saved) { const user = saved.data as User; setCacheScope(user.id); set({ user, status: 'signedIn' }); return }
    }
    setCacheScope(null)
    set({ user: null, status: 'signedOut' })
  },

  async login(email, password) {
    const res = await post<AuthResponse>('/api/v1/auth/login', { email, password })
    setAccessToken(res.accessToken)
    setCacheScope(res.user.id); void saveCache('session:user', res.user)
    set({ user: res.user, status: 'signedIn' })
  },

  async register(fullName, email, password) {
    await post('/api/v1/auth/register', { fullName, email, password })
    await getState().login(email, password)
  },

  async logout() {
    try { await post('/api/v1/auth/logout') } finally {
      setAccessToken(null)
      setCacheScope(null)
      await clearCache()   // a shared device must not keep the last person's tickets
      set({ user: null, status: 'signedOut' })
    }
  },

  async updateProfile(fullName, phone) {
    const user = await put<User>('/api/v1/users/me', { fullName, phone })
    set({ user })
  },
}))
