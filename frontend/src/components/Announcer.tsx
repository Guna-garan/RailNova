import { create } from 'zustand'
import { useAccessibility } from '../store/accessibility'
import { speak } from '../voice/speech'

interface AnnouncerState {
  polite: string
  assertive: string
  say: (message: string, priority?: 'polite' | 'assertive') => void
}

const useAnnouncer = create<AnnouncerState>((set) => ({
  polite: '',
  assertive: '',
  say: (message, priority = 'polite') => {
    // Clear first so repeating the same message is announced again.
    set({ [priority]: '' } as Partial<AnnouncerState>)
    setTimeout(() => set({ [priority]: message } as Partial<AnnouncerState>), 50)
    const p = useAccessibility.getState().prefs
    if (p.textToSpeech && message) speak(message, p.language, p.speechRate, priority === 'assertive')
  },
}))

export const announce = (message: string, priority: 'polite' | 'assertive' = 'polite') =>
  useAnnouncer.getState().say(message, priority)

/** Two always-present live regions that screen readers listen to for status updates. */
export function Announcer() {
  const { polite, assertive } = useAnnouncer()
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{polite}</div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">{assertive}</div>
    </>
  )
}
