import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { HeroScene } from '../components/HeroScene'
import { DataSourceNote } from '../components/DataSourceNote'
import { LiveTrains } from '../components/LiveTrains'
import { LineReveal } from '../components/LineReveal'
import { TextReveal } from '../components/TextReveal'
import { Reveal } from '../components/Reveal'
import { SearchForm } from '../components/SearchForm'
import {
  AccessibleIcon, ArrowRightIcon, BoltIcon, CheckIcon, CompassIcon, GlobeIcon, MapPinIcon,
  RouteIcon, ShieldIcon, TicketIcon, TrainIcon, UsersIcon,
} from '../components/Icons'
import { UiverseButton } from '../components/UiverseButton'
import { usePageTitle } from '../hooks/usePageTitle'
import { useT } from '../i18n/useT'
import { getLiveBoard } from '../services/tracking'
import { formatShortDate, popularJourneyDate } from '../utils/format'

const CORRIDORS = [
  { label: 'Chennai Egmore → Madurai', from: 'MS', to: 'MDU', time: '7h 30m' },
  { label: 'Chennai Central → Coimbatore', from: 'MAS', to: 'CBE', time: '7h 05m' },
  { label: 'Chennai Central → Bengaluru', from: 'MAS', to: 'SBC', time: '6h 20m' },
  { label: 'Madurai → Chennai Egmore', from: 'MDU', to: 'MS', time: '7h 40m' },
]

const TICKETS = [
  {
    id: 'reserved' as const,
    icon: TicketIcon,
    points: ['Compare every class', 'Choose berth preference', 'Clear fare breakdown'],
    link: '/trains',
  },
  {
    id: 'unreserved' as const,
    icon: TrainIcon,
    points: ['No seat reservation', 'Digital pass with QR', 'Valid for the whole day'],
    link: '/unreserved',
  },
  {
    id: 'platform' as const,
    icon: MapPinIcon,
    points: ['Quick station entry', 'Choose visitor count', 'Instant digital pass'],
    link: '/platform',
  },
]

const EVERYONE = [
  { title: 'Screen readers and keyboards', text: 'Logical headings, visible focus, labelled forms and results announced as they load.', badge: 'Available now' },
  { title: 'Clear about what is real', text: 'Sample timetables and every live position are labelled by source. Nothing pretends to be official railway data.', badge: 'Available now' },
  { title: 'English, Tamil and Hindi', text: 'Language choice with matching voice support on the main booking screens.', badge: 'Draft translations' },
  { title: 'Offline journey access', text: 'Saved tickets and journeys with a clear timestamp when the signal drops.', badge: 'Available now' },
]

const FAQ = [
  { q: 'How do I change text size, contrast or motion?', a: 'Choose Accessibility at the top of any page. Larger text, high contrast, reduced motion and a light appearance take effect straight away and are saved for next time.' },
  { q: 'What exactly is live on RailNova?', a: 'The live network board updates every 25 seconds with each train’s position, delay and next station. When an authorised feed pushes a position, that train is marked as live; when no fresh feed exists, its position is projected from the timetable and labelled as simulated. The screen never mixes the two labels.' },
  { q: 'How is FastPass different from booking?', a: 'FastPass lets you prepare passengers, class and fare before Tatkal opens. The moment it opens you confirm your password, review and pay. Seats, rules and checks are never skipped.' },
  { q: 'Can I use a screen reader to search?', a: 'Yes. Station search announces how many matches it found and works with the arrow keys, and results are announced when they load.' },
  { q: 'What if my payment goes through but I do not see a ticket?', a: 'Check the booking status first. RailNova reconciles payments before asking you to pay again, so you never pay twice for the same seats.' },
]

const JOURNEY_STEPS = [
  { title: 'Prepare', text: 'Passengers, class and fare saved before Tatkal opens.', icon: UsersIcon },
  { title: 'Reconfirm', text: 'One password check and a final review of every detail.', icon: ShieldIcon },
  { title: 'Pay in seconds', text: 'A pre-filled, pre-validated checkout instead of a rush to type.', icon: BoltIcon },
]

export function HomePage() {
  usePageTitle('Home')
  const t = useT()
  // After 18:00 IST, same-day popular services have usually departed, so the links move to tomorrow.
  const popularDate = popularJourneyDate()
  const live = useQuery({
    queryKey: ['live-board', 6],
    queryFn: () => getLiveBoard(6),
    refetchInterval: 25_000,
    staleTime: 10_000,
    retry: 1,
  })
  const running = live.data?.trainsRunning ?? 0

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden" aria-labelledby="hero-title">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-10 h-72 w-72 rounded-full accent-tint blur-3xl" />
          <div className="absolute right-0 top-40 h-80 w-80 rounded-full brand-tint blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-8 pt-10 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pt-16">
          <div>
            <LineReveal
              as="h1"
              id="hero-title"
              className="display-1"
              lines={[t('home.title1'), <span className="whitespace-nowrap text-brand">{t('home.title2')}</span>]}
              stagger={110}
            />
            <TextReveal as="p" className="lead mt-5 max-w-xl" text={t('home.lead')} delay={220} />

            <div className="mt-7 flex flex-wrap gap-3">
              <UiverseButton to="/trains" size="md">Find your train</UiverseButton>
              <Link to="/track" className="btn btn-secondary px-6">
                <RouteIcon /> Live train board
              </Link>
            </div>

            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-5">
              <div>
                <dt className="text-xs uppercase tracking-widest text-muted">Running now</dt>
                <dd className="stat-num mt-1">{running || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-widest text-muted">Booking window</dt>
                <dd className="stat-num mt-1">60<span className="ml-1 text-base font-semibold text-muted">days</span></dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-widest text-muted">Accessibility</dt>
                <dd className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-ok"><CheckIcon /> WCAG 2.2</dd>
              </div>
            </dl>
          </div>

          <Reveal variant="scale" delay={120}>
            <HeroScene running={running} />
          </Reveal>
        </div>
      </section>

      {/* Search deck */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-4 sm:px-6" aria-labelledby="find-title">
        <Reveal>
          <div className="rounded-[2rem] border border-line card-glass p-2 shadow-2xl backdrop-blur-xl">
            <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-3 sm:px-5">
              <div>
                <p className="eyebrow">Plan a journey</p>
                <LineReveal
                  as="h2"
                  id="find-title"
                  className="mt-1.5 font-display text-2xl font-extrabold"
                  lines={[t('home.find')]}
                  delay={60}
                />
              </div>
              <TextReveal as="p" className="text-xs text-muted" text="Up to 6 passengers · Seats held for 10 minutes" />
            </div>
            <div className="mt-3"><SearchForm embedded /></div>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <p className="mr-1 text-sm font-semibold text-muted">{t('home.popular')}</p>
            {CORRIDORS.map((c) => (
              <Link
                key={c.label}
                to={`/trains?from=${c.from}&to=${c.to}&date=${popularDate}`}
                title={`Trains on ${formatShortDate(popularDate)}`}
                className="chip"
              >
                {c.label} <span className="text-xs text-muted tnum">{c.time}</span>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Live network */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="live-title">
        <Reveal>
          <div id="live-title"><LiveTrains limit={6} /></div>
        </Reveal>
        <Reveal delay={100}>
          <div className="mt-6"><DataSourceNote text={live.data?.dataSource} /></div>
        </Reveal>
      </section>

      {/* Ticket types */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="ways-title">
        <Reveal>
          <p className="eyebrow">One platform, every ticket</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <LineReveal as="h2" id="ways-title" className="display-2" lines={[t('home.waysTitle')]} delay={80} />
            <TextReveal as="p" className="max-w-md text-muted" text="The same clear steps, readable fare summaries and screen-reader-friendly digital tickets, whichever way you travel." />
          </div>
        </Reveal>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TICKETS.map((k, i) => {
            const Icon = k.icon
            return (
              <Reveal key={k.id} delay={i * 90} as="article" className="group card card-hover tilt flex flex-col overflow-hidden">
                <div className="flex items-start justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-brand"><Icon /></span>
                  <span className="text-xs font-semibold uppercase tracking-widest text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-xl font-bold">{t(`ticket.${k.id}` as 'ticket.reserved')}</h3>
                <TextReveal as="p" className="mt-2 text-sm text-muted" text={t(`ticket.${k.id}Text` as 'ticket.reservedText')} />
                <ul className="mt-4 space-y-2 text-sm">
                  {k.points.map((p) => (
                    <li key={p} className="flex items-center gap-2 text-muted"><CheckIcon /> {p}</li>
                  ))}
                </ul>
                <Link to={k.link} className="btn btn-secondary mt-6 w-full justify-between">
                  {t(`ticket.${k.id}Action` as 'ticket.reservedAction')} <ArrowRightIcon />
                </Link>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* FastPass / Tatkal */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6" aria-labelledby="fastpass-title">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface">
            <div aria-hidden="true" className="absolute inset-0 panel-grid opacity-50" />
            <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.05fr_0.95fr]">
              <div>
                <p className="eyebrow"><BoltIcon /> FastPass · Tatkal</p>
                <LineReveal
                  as="h2"
                  id="fastpass-title"
                  className="mt-4 display-2"
                  lines={['Beat the Tatkal rush,', 'not the rules.']}
                  delay={80}
                />
                <TextReveal
                  as="p"
                  className="lead mt-4 max-w-xl"
                  text="Enter passenger details before the window opens. When it does, you are already reviewed and ready — confirm your password and pay, instead of typing against the clock."
                  delay={140}
                />
                <div className="mt-7 grid gap-3 sm:grid-cols-3">
                  {JOURNEY_STEPS.map((s, i) => {
                    const Icon = s.icon
                    return (
                      <div key={s.title} className="rounded-2xl border border-line bg-page p-4">
                        <div className="flex items-center justify-between">
                          <Icon />
                          <span className="text-xs font-semibold text-brand">Step {i + 1}</span>
                        </div>
                        <TextReveal as="p" className="mt-3 font-semibold" text={s.title} />
                        <TextReveal as="p" className="mt-1 text-xs text-muted" text={s.text} />
                      </div>
                    )
                  })}
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link to="/fastpass" className="btn btn-primary sheen">Open FastPass <ArrowRightIcon /></Link>
                  <Link to="/help#tatkal" className="btn btn-ghost">How Tatkal works</Link>
                </div>
              </div>

              <div className="relative">
                <div className="mx-auto max-w-sm rounded-3xl border border-line glass-panel p-5 shadow-2xl backdrop-blur">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">Tatkal window</p>
                    <span className="rounded-full border border-warn px-2.5 py-1 text-[11px] font-semibold text-warn">Prep now</span>
                  </div>
                  <div className="mt-5 flex items-center justify-center">
                    <div className="relative grid h-40 w-40 place-items-center rounded-full border-2 border-line">
                      <div className="absolute inset-2 rounded-full" style={{ background: 'conic-gradient(rgb(var(--c-glow) / .55) 0 68%, transparent 68% 100%)', mask: 'radial-gradient(farthest-side, transparent calc(100% - 9px), black calc(100% - 9px))', WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 9px), black calc(100% - 9px))' }} />
                      <div className="text-center">
                        <p className="text-xs uppercase tracking-widest text-muted">Ready</p>
                        <p className="stat-num">2 of 3</p>
                        <p className="text-xs text-muted">passengers added</p>
                      </div>
                    </div>
                  </div>
                  <ul className="mt-5 space-y-2 text-sm">
                    <li className="flex items-center justify-between"><span className="text-muted">Train and class</span><span className="inline-flex items-center gap-1 text-ok"><CheckIcon /> Ready</span></li>
                    <li className="flex items-center justify-between"><span className="text-muted">Passengers</span><span className="inline-flex items-center gap-1 text-ok"><CheckIcon /> Ready</span></li>
                    <li className="flex items-center justify-between"><span className="text-muted">Payment method</span><span className="text-warn">Add at checkout</span></li>
                  </ul>
                  <p className="mt-4 rounded-xl border border-line bg-raised px-3 py-2 text-[11px] leading-relaxed text-muted">
                    Illustration of a prepared plan. FastPass never skips checks, quotas or railway rules.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Tracking + accessibility */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="tracking-title">
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <Reveal as="article" className="card card-hover relative overflow-hidden p-6 sm:p-8">
            <div aria-hidden="true" className="absolute -right-16 -top-16 h-64 w-64 rounded-full accent-tint blur-3xl" />
            <p className="eyebrow"><CompassIcon /> Live tracking</p>
            <LineReveal
              as="h2"
              id="tracking-title"
              className="mt-4 display-2"
              lines={['See the journey,', 'not just the timetable.']}
              delay={80}
            />
            <TextReveal
              as="p"
              className="mt-3 max-w-xl text-muted"
              text="Follow a train on a 2D map, explore the route in 3D, or read the same updates as a plain list of stations. Every view tells the same story — delay, last stop, next stop and expected time."
            />

            <div className="mt-7 rounded-2xl border border-line glass-panel p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold">2D map</span>
                <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold">3D route</span>
                <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold">Text only</span>
                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted"><span className="live-dot" /> Updated 12s ago</span>
              </div>
              <svg viewBox="0 0 520 130" className="mt-4 h-32 w-full" role="img" aria-label="Illustration of a route with a train between two stations">
                <defs>
                  <linearGradient id="routeStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--c-brand)" />
                    <stop offset="100%" stopColor="var(--c-accent)" />
                  </linearGradient>
                </defs>
                <path d="M30 100 C140 100 150 30 260 30 S390 100 490 100" fill="none" stroke="var(--c-line)" strokeWidth="3" strokeDasharray="6 8" />
                <path d="M30 100 C140 100 150 30 260 30 S390 100 490 100" fill="none" stroke="url(#routeStroke)" strokeWidth="3" strokeDasharray="520" strokeDashoffset="190" strokeLinecap="round" />
                {[{ x: 30, y: 100 }, { x: 260, y: 30 }, { x: 490, y: 100 }].map((p) => (
                  <g key={`${p.x}-${p.y}`}>
                    <circle cx={p.x} cy={p.y} r="7" fill="var(--c-surface)" stroke="var(--c-brand)" strokeWidth="3" />
                  </g>
                ))}
                <circle cx="320" cy="62" r="10" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="3" />
                <circle cx="320" cy="62" r="3.5" fill="var(--c-accent)" />
                <text x="30" y="124" fill="var(--c-muted)" fontSize="11">Chennai</text>
                <text x="238" y="22" fill="var(--c-muted)" fontSize="11">Villupuram</text>
                <text x="450" y="124" fill="var(--c-muted)" fontSize="11">Madurai</text>
              </svg>
            </div>
            <Link to="/track" className="btn btn-secondary mt-6">Open the live board <ArrowRightIcon /></Link>
          </Reveal>

          <div className="grid gap-4" id="accessibility">
            {EVERYONE.map((e, i) => (
              <Reveal key={e.title} delay={i * 70} as="article" className="card card-hover p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{e.title}</h3>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${e.badge === 'Available now' ? 'border-ok text-ok' : 'border-warn text-warn'}`}>{e.badge}</span>
                </div>
                <TextReveal as="p" className="mt-2 text-sm text-muted" text={e.text} />
              </Reveal>
            ))}
            <Reveal>
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-sm">
                <AccessibleIcon />
                <span className="text-muted">Need the settings now?</span>
                <Link to="/help#accessibility" className="font-semibold text-brand hover:underline">Accessibility help <ArrowRightIcon /></Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Proof strip */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6" aria-label="RailNova at a glance">
        <Reveal>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              { k: '60', l: 'days of booking window', i: CalendarLike },
              { k: '6', l: 'travel classes compared', i: TicketIcon },
              { k: '3', l: 'languages on main screens', i: GlobeIcon },
              { k: '25s', l: 'live board refresh', i: RouteIcon },
            ].map((s) => (
              <div key={s.l} className="bg-surface p-6">
                <s.i />
                <p className="stat-num mt-4">{s.k}</p>
                <TextReveal as="p" className="mt-1 text-sm text-muted" text={s.l} />
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-20 sm:px-6" aria-labelledby="faq-title">
        <Reveal>
          <p className="eyebrow">Straight answers</p>
          <LineReveal
            as="h2"
            id="faq-title"
            className="mt-3 display-2"
            lines={['Frequently asked', 'questions']}
            delay={80}
          />
        </Reveal>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {FAQ.map((f, i) => (
            <Reveal key={f.q} delay={i * 50}>
              <details className="group py-5">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                  {f.q}
                  <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <TextReveal as="p" className="mt-3 max-w-3xl text-muted" text={f.a} />
              </details>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">
          More detail in <Link to="/help" className="font-semibold text-brand hover:underline">Passenger assistance</Link>.
        </p>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6" aria-labelledby="cta-title">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-line p-8 sm:p-12" style={{ background: 'linear-gradient(115deg, rgb(var(--c-glow) / .16), rgb(var(--c-accent-glow) / .10) 55%, transparent)' }}>
            <div aria-hidden="true" className="absolute -right-10 -top-16 h-64 w-64 rounded-full brand-tint blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <LineReveal
                  as="h2"
                  id="cta-title"
                  className="display-2"
                  lines={['Your next journey', 'starts here.']}
                  delay={80}
                />
                <TextReveal as="p" className="mt-2 max-w-xl text-muted" text="Search, prepare and track in one place. No queues to refresh, no forms to rush." />
              </div>
              <div className="flex flex-wrap gap-3">
                <UiverseButton to="/register" size="md">Create an account</UiverseButton>
                <Link to="/help" className="btn btn-secondary">Talk to support</Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  )
}

/** Small calendar glyph; kept local so the proof strip stays a single expression. */
function CalendarLike() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
}
