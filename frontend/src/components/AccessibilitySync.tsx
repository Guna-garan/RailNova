import { useEffect, useRef } from 'react'
import { get, put } from '../services/api'
import { applyPrefs, defaultPrefs, useAccessibility } from '../store/accessibility'
import { useAuth } from '../store/auth'
import type { AccessibilityPrefs } from '../types/api'

/** Applies settings to the page, and keeps them in step with the signed-in account. */
export function AccessibilitySync() {
  const status = useAuth((s) => s.status)
  const prefs = useAccessibility((s) => s.prefs)
  const theme = useAccessibility((s) => s.theme)
  const replace = useAccessibility((s) => s.replace)
  const loaded = useRef(false)

  useEffect(() => { applyPrefs(prefs, theme) }, [prefs, theme])

  useEffect(() => {
    if (status !== 'signedIn') { loaded.current = false; return }
    let cancelled = false
    get<AccessibilityPrefs>('/api/v1/users/me/accessibility')
      .then((server) => {
        if (cancelled) return
        const isDefault = JSON.stringify(server) === JSON.stringify(defaultPrefs)
        if (isDefault) void put('/api/v1/users/me/accessibility', useAccessibility.getState().prefs).catch(() => {})
        else replace(server)
        loaded.current = true
      })
      .catch(() => { loaded.current = true })
    return () => { cancelled = true }
  }, [status, replace])

  useEffect(() => {
    if (status !== 'signedIn' || !loaded.current) return
    const t = setTimeout(() => { void put('/api/v1/users/me/accessibility', prefs).catch(() => {}) }, 600)
    return () => clearTimeout(t)
  }, [prefs, status])

  return null
}
