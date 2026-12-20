import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AccessibilityPrefs } from '../types/api'

export const defaultPrefs: AccessibilityPrefs = {
  screenReaderMode: false,
  voiceGuidance: false,
  textToSpeech: false,
  highContrast: false,
  largeText: false,
  reducedMotion: false,
  language: 'en',
  speechRate: 1,
}

export type Theme = 'dark' | 'light'

interface State {
  prefs: AccessibilityPrefs
  theme: Theme
  setPref: <K extends keyof AccessibilityPrefs>(key: K, value: AccessibilityPrefs[K]) => void
  setTheme: (theme: Theme) => void
  replace: (prefs: AccessibilityPrefs) => void
}

/** Kept locally so settings apply before sign-in, and synced to the account once signed in. */
export const useAccessibility = create<State>()(
  persist(
    (set) => ({
      prefs: defaultPrefs,
      theme: 'light',
      setPref: (key, value) => set((s) => ({ prefs: { ...s.prefs, [key]: value } })),
      setTheme: (theme) => set({ theme }),
      replace: (prefs) => set({ prefs }),
    }),
    { name: 'railnova-accessibility' },
  ),
)

export function applyPrefs(p: AccessibilityPrefs, theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('large-text', p.largeText)
  root.classList.toggle('contrast', p.highContrast)
  root.classList.toggle('reduce-motion', p.reducedMotion)
  root.classList.toggle('theme-dark', theme === 'dark')
  root.lang = p.language
}
