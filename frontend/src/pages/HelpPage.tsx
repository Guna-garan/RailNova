import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { usePageTitle } from '../hooks/usePageTitle'
import {
  AccessibleIcon, ArrowRightIcon, BoltIcon, CheckIcon, MailIcon, MapPinIcon,
  RouteIcon, ShieldIcon, TicketIcon,
} from '../components/Icons'

const SECTIONS = [
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'tatkal', label: 'Tatkal and FastPass' },
  { id: 'live', label: 'Live tracking' },
  { id: 'data', label: 'Data and payments' },
  { id: 'security', label: 'Account security' },
  { id: 'contact', label: 'Contact' },
]

export function HelpPage() {
  usePageTitle('Passenger assistance')
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[0.32fr_1fr]">
        <aside>
          <nav aria-label="On this page" className="sticky top-28">
            <p className="eyebrow">Passenger assistance</p>
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight">Help, without the runaround.</h1>
            <p className="mt-3 text-sm text-muted">Every answer below is written in plain language and works with a keyboard or screen reader.</p>
            <ul className="mt-6 space-y-1 border-l border-line">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block min-h-[40px] rounded-r-lg border-l-2 border-transparent px-4 py-2 text-sm font-medium text-muted hover:border-brand hover:bg-raised hover:text-ink">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
            <Link to="/trains" className="btn btn-primary mt-6 w-full">Book a journey <ArrowRightIcon /></Link>
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">
          <Reveal as="section" className="card scroll-mt-28 p-6 sm:p-8" aria-labelledby="accessibility">
            <SectionHead id="accessibility" icon={<AccessibleIcon />} title="Accessibility" kicker="Built in, not bolted on" />
            <p className="mt-4 text-muted">
              RailNova targets WCAG 2.2 AA. Every form control has a visible label, results load into announced regions,
              and focus moves to the new page heading after navigation.
            </p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                'Larger text, up to 125%',
                'High contrast borders and text',
                'Reduced motion for every animation',
                'Light or dark appearance',
                'Full keyboard operation',
                'Text alternative for every map and 3D view',
              ].map((t) => <li key={t} className="flex items-start gap-2 text-sm"><span className="mt-0.5 text-ok"><CheckIcon /></span><span>{t}</span></li>)}
            </ul>
            <div className="mt-6 rounded-2xl border border-line bg-raised p-4">
              <p className="text-sm font-semibold">Open the settings</p>
              <p className="mt-1 text-sm text-muted">Choose <strong className="text-ink">Accessibility</strong> in the header, on any page. Changes apply immediately and are saved to your account.</p>
            </div>
          </Reveal>

          <Reveal as="section" className="card scroll-mt-28 p-6 sm:p-8" aria-labelledby="tatkal">
            <SectionHead id="tatkal" icon={<BoltIcon />} title="Tatkal and FastPass" kicker="Prepare early, still confirm everything" />
            <p className="mt-4 text-muted">
              Tatkal seats open at a fixed time and sell quickly. FastPass lets you store the parts that do not change —
              passengers, class, stations and fare estimate — before the window opens.
            </p>
            <ol className="mt-5 space-y-3">
              {[
                'Search for a train and choose “Prepare FastPass for Tatkal”.',
                'Add every passenger exactly as it appears on their ID.',
                'When booking opens, confirm your password once, review the fare and pay.',
              ].map((s, i) => (
                <li key={s} className="flex gap-3 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-on-brand">{i + 1}</span>
                  <span className="text-muted">{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 rounded-xl border border-warn px-4 py-3 text-sm text-muted">
              <span className="font-semibold text-ink">Never skipped: </span>
              railway quotas, availability checks, password re-confirmation or payment authorisation. FastPass is not a queue-jumping tool and cannot hold Tatkal seats before opening.
            </p>
          </Reveal>

          <Reveal as="section" className="card scroll-mt-28 p-6 sm:p-8" aria-labelledby="live">
            <SectionHead id="live" icon={<RouteIcon />} title="Live tracking" kicker="2D map, 3D route, or plain text" />
            <p className="mt-4 text-muted">
              Open the live board to see every train currently moving. Each train page shows the last station, the next
              station, the delay and a progress figure, with an optional map and 3D view.
            </p>
            <p className="mt-3 text-muted">
              Each run is labelled with its source. When an authorised operator feed pushes a position, that run is
              marked <strong className="text-ink">live</strong>. When no fresh position exists, the same screens project
              from the timetable and label it <strong className="text-ink">simulated</strong>. Both are shown in words,
              never as an unmarked guess.
            </p>
            <Link to="/track" className="btn btn-secondary mt-5"><MapPinIcon /> Open the live board</Link>
          </Reveal>

          <Reveal as="section" className="card scroll-mt-28 p-6 sm:p-8" aria-labelledby="data">
            <SectionHead id="data" icon={<TicketIcon />} title="Data and payments" kicker="Honest about the prototype" />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line p-4">
                <p className="font-semibold">Timetables and fares</p>
                <p className="mt-1 text-sm text-muted">Sample data built for this platform. Not official railway information.</p>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <p className="font-semibold">Payments</p>
                <p className="mt-1 text-sm text-muted">A sandbox gateway with signed callbacks. No real money is taken, and duplicate callbacks cannot charge twice.</p>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <p className="font-semibold">Tickets</p>
                <p className="mt-1 text-sm text-muted">Digital tickets carry a signed QR code plus a complete written version for screen readers.</p>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <p className="font-semibold">Offline copies</p>
                <p className="mt-1 text-sm text-muted">Saved journeys are timestamped and cleared on sign-out. Nothing that changes data is ever served from a saved copy.</p>
              </div>
            </div>
          </Reveal>

          <Reveal as="section" className="card scroll-mt-28 p-6 sm:p-8" aria-labelledby="security">
            <SectionHead id="security" icon={<ShieldIcon />} title="Account security" kicker="Short sessions, long memory" />
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li><strong className="text-ink">Tokens rotate.</strong> Access tokens last 15 minutes; the refresh token is HttpOnly, SameSite=Strict and rotated on every use.</li>
              <li><strong className="text-ink">Rate limited.</strong> Repeated failed sign-ins lock the account briefly instead of allowing unlimited guesses.</li>
              <li><strong className="text-ink">Your data is yours.</strong> Saved journeys are scoped to your account and removed from this device when you sign out.</li>
              <li><strong className="text-ink">See something odd?</strong> Sign out everywhere by changing your password from My journeys.</li>
            </ul>
          </Reveal>

          <Reveal as="section" className="scroll-mt-28 rounded-3xl border border-line p-6 sm:p-8" aria-labelledby="contact" style={{ background: 'linear-gradient(120deg, rgb(var(--c-glow) / .14), transparent)' }}>
            <SectionHead id="contact" icon={<MailIcon />} title="Still stuck?" kicker="We answer in plain language" />
            <p className="mt-4 text-muted">
              For anything a booking screen cannot explain, write to <a href="mailto:help@railnova.local" className="font-semibold text-brand underline">help@railnova.local</a>.
              Include your booking reference if you have one. Never send your password or card number.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/dashboard" className="btn btn-secondary">Go to my journeys</Link>
              <Link to="/trains" className="btn btn-primary">Search trains <ArrowRightIcon /></Link>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  )
}

function SectionHead({ id, icon, title, kicker }: { id: string; icon: React.ReactNode; title: string; kicker: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-raised text-brand">{icon}</span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">{kicker}</p>
        <h2 id={id} className="mt-1 text-2xl font-bold">{title}</h2>
      </div>
    </div>
  )
}
