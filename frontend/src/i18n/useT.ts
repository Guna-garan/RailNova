import { useCallback } from 'react'
import { useAccessibility } from '../store/accessibility'
import { translate, type MessageKey } from './messages'

/** Returns a function that gives the text for a key in the passenger's chosen language. */
export function useT() {
  const lang = useAccessibility((s) => s.prefs.language)
  return useCallback((key: MessageKey, vars?: Record<string, string>) => translate(lang, key, vars), [lang])
}

export const statusLabel = (t: ReturnType<typeof useT>, status: string, fallback: string) => {
  const key = `status.${status}` as MessageKey
  const text = t(key)
  return text && !text.startsWith('status.') ? text : fallback
}
