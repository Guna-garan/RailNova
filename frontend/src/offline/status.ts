import type { QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { announce } from '../components/Announcer'

interface OfflineState {
  online: boolean
  /** When the information on screen was saved, if any of it came from the saved copy. */
  cachedAt: number | null
  setOnline: (online: boolean) => void
  servedFromCache: (at: number) => void
  fresh: () => void
}

export const useOffline = create<OfflineState>((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  cachedAt: null,
  setOnline: (online) => set({ online }),
  servedFromCache: (at) => set({ cachedAt: at }),
  fresh: () => set((s) => (s.cachedAt === null ? s : { cachedAt: null })),
}))

/** Listens for the connection coming and going. When it returns, everything on screen is refreshed. */
export function watchConnection(client: QueryClient, say: (key: 'offline.banner' | 'offline.back') => string) {
  const on = () => { useOffline.getState().setOnline(true); announce(say('offline.back')); void client.invalidateQueries() }
  const off = () => { useOffline.getState().setOnline(false); announce(say('offline.banner'), 'assertive') }
  window.addEventListener('online', on)
  window.addEventListener('offline', off)
  return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
}
