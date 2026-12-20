import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { getTicket } from '../services/payments'
import { getBooking, listBookings } from '../services/reservations'
import { searchStations } from '../services/trains'
import { useAccessibility } from '../store/accessibility'
import { useAuth } from '../store/auth'
import { describe, departureSpeech, EXAMPLES, parseCommand, ticketSpeech, type Command } from '../voice/commands'
import { recognitionCtor, recognitionLocale, speak, speechOutputSupported, stopSpeaking } from '../voice/speech'
import { toIsoDate } from '../utils/format'
import { announce } from './Announcer'

/**
 * Voice and typed requests, always shown back to the passenger before anything happens.
 * It can only open pages and read information aloud. Booking, paying and cancelling are never done by voice.
 */
export function VoiceAssistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const navigate = useNavigate()
  const ref = useRef<HTMLDialogElement>(null)
  const prefs = useAccessibility((s) => s.prefs)
  const signedIn = useAuth((s) => s.status === 'signedIn')
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Command | null>(null)
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)
  const [listening, setListening] = useState(false)
  const Recognition = recognitionCtor()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal?.()
    if (!open && d.open) d.close()
  }, [open])

  function understand(e?: FormEvent) {
    e?.preventDefault()
    const c = parseCommand(text)
    setPending(c)
    setMessage(c ? '' : 'Sorry, I did not understand that. You could try one of the examples below.')
    if (c) announce(`I understood: ${describe(c)}. Choose Do it to continue, or Cancel.`)
  }

  function listen() {
    if (!Recognition) return
    const r = new Recognition()
    r.lang = recognitionLocale(prefs.language)
    r.interimResults = false
    r.maxAlternatives = 1
    r.onresult = (ev) => { setText(ev.results[0][0].transcript); setListening(false) }
    r.onerror = () => { setListening(false); setMessage('I could not hear that. You can type your request instead.') }
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }

  async function latestConfirmed() {
    const list = await listBookings()
    return list.items.find((b) => b.status === 'CONFIRMED')
  }

  async function run() {
    const c = pending
    if (!c) return
    setPending(null)
    try {
      if (c.kind === 'search') {
        const [from, to] = await Promise.all([searchStations(c.from), searchStations(c.to)])
        if (!from[0] || !to[0]) { setMessage('I could not find one of those stations. Please try again, or use the search form.'); return }
        onClose(); navigate(`/trains?from=${from[0].code}&to=${to[0].code}&date=${toIsoDate(new Date())}`)
      } else if (c.kind === 'journeys') { onClose(); navigate('/dashboard')
      } else if (c.kind === 'track') { onClose(); navigate('/track')
      } else if (c.kind === 'home') { onClose(); navigate('/')
      } else if (c.kind === 'notifications') { onClose(); navigate('/notifications')
      } else if (c.kind === 'fastpass') { onClose(); navigate('/fastpass')
      } else {
        if (!signedIn) { setMessage('Please sign in first, then ask again.'); return }
        const b = await latestConfirmed()
        if (!b) { setMessage('You have no confirmed bookings yet.'); return }
        const said = c.kind === 'readTicket' ? ticketSpeech(await getTicket(b.id)) : departureSpeech(await getBooking(b.id))
        setMessage(said)
        if (!speak(said, prefs.language, prefs.speechRate)) setMessage(`${said} (Your device cannot read aloud, so it is written here.)`)
      }
    } catch {
      setMessage('Something went wrong. Please try again.')
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="voice-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }}
            className="w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-line bg-surface p-6 text-ink backdrop:bg-black/60">
      <div className="flex items-start justify-between gap-4">
        <h2 id="voice-title" className="text-2xl font-bold">{t('voice.title')}</h2>
        <button type="button" className="btn btn-secondary px-5" onClick={onClose}>{t('a11y.close')}</button>
      </div>
      <p className="mt-2 text-muted">{t('voice.lead')}</p>
      <p className="mt-2 text-sm text-muted">For your safety, booking, payment and cancelling always use the screen, never your voice.</p>

      <form onSubmit={understand} className="mt-4 space-y-3">
        <label htmlFor="voice-text" className="block text-base font-medium">Your request</label>
        <input id="voice-text" className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[0]} autoComplete="off" />
        {Recognition && (
          <div className="rounded-2xl border border-line p-3">
            <div className="flex items-start gap-3">
              <input id="voice-consent" type="checkbox" className="mt-1 h-6 w-6 accent-[var(--c-brand)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <label htmlFor="voice-consent" className="text-sm">I understand that my browser may send my voice to its own speech service to turn it into text. RailNova does not receive the recording.</label>
            </div>
            <button type="button" className="btn btn-secondary mt-3" disabled={!consent || listening} onClick={listen}>{listening ? 'Listening' : 'Start listening'}</button>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Understand my request</button>
          {speechOutputSupported() && <button type="button" className="btn btn-secondary" onClick={stopSpeaking}>{t('ticket.stopReading')}</button>}
        </div>
      </form>

      {pending && (
        <div className="card mt-4 border-2 border-brand" role="group" aria-labelledby="voice-understood">
          <p id="voice-understood" className="text-lg font-semibold">I understood: {describe(pending)}.</p>
          <div className="mt-3 flex gap-3">
            <button type="button" className="btn btn-primary" onClick={() => void run()}>Do it</button>
            <button type="button" className="btn btn-secondary" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role="status" className="mt-4 rounded-2xl border border-line bg-raised px-4 py-3">{message}</p>}

      <h3 className="mt-6 text-base font-semibold">You can ask</h3>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-muted">{EXAMPLES.map((x) => <li key={x}>{x}</li>)}</ul>
    </dialog>
  )
}
