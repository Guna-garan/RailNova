import type { Lang } from '../i18n/messages'

const LOCALE: Record<Lang, string> = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' }

export const speechOutputSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Reads text aloud with the device's own voice. Returns false when the device cannot speak. */
export function speak(text: string, lang: Lang, rate = 1, interrupt = true): boolean {
  if (!speechOutputSupported()) return false
  const synth = window.speechSynthesis
  if (interrupt) synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = LOCALE[lang]
  u.rate = Math.min(2, Math.max(0.5, rate))
  const voice = synth.getVoices?.().find((v) => v.lang === LOCALE[lang]) ?? synth.getVoices?.().find((v) => v.lang.startsWith(lang))
  if (voice) u.voice = voice
  synth.speak(u)
  return true
}

export const stopSpeaking = () => { if (speechOutputSupported()) window.speechSynthesis.cancel() }
export const pauseSpeaking = () => { if (speechOutputSupported()) window.speechSynthesis.pause() }
export const resumeSpeaking = () => { if (speechOutputSupported()) window.speechSynthesis.resume() }

/** The browser's speech-to-text, if it has one. Many browsers send the recording to their maker's servers. */
type RecognitionCtor = new () => {
  lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void
}
export function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}
export const recognitionLocale = (lang: Lang) => LOCALE[lang]
