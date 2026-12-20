import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { useAuth } from '../store/auth'
import { AnimatedBackground } from './AnimatedBackground'
import { announce } from './Announcer'
import {
  AccessibleIcon, ArrowRightIcon, BoltIcon, CloseIcon, MapPinIcon, MenuIcon, MicIcon,
  RouteIcon, TicketIcon, UserIcon as UserGlyph,
} from './Icons'
import { Logo } from './Logo'
import { UiverseButton } from './UiverseButton'

interface Props {
  onOpenAccessibility: () => void
  onOpenVoice: () => void
}

export function Header({ onOpenAccessibility, onOpenVoice }: Props) {
  const { user, status, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const t = useT()
  const signedIn = status === 'signedIn'
  const [scrolled, setScrolled] = useState(false)
  const [progress, setProgress] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)
  const mobileDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const top = window.scrollY
        setScrolled(top > 10)
        const height = document.documentElement.scrollHeight - window.innerHeight
        setProgress(height > 0 ? Math.min(100, (top / height) * 100) : 0)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame) }
  }, [])

  // Close menus on navigation.
  useEffect(() => {
    setMenuOpen(false)
    setAccountOpen(false)
    if (mobileDialog.current?.open) mobileDialog.current.close()
  }, [location.pathname])

  // The sheet only exists in the DOM while open, so its links are never duplicated
  // in the accessibility tree and the page stays light while it is closed.
  useEffect(() => {
    if (menuOpen) mobileDialog.current?.showModal?.()
  }, [menuOpen])

  useEffect(() => {
    if (!accountOpen) return
    const onPointer = (e: PointerEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAccountOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [accountOpen])

  async function signOut() {
    setAccountOpen(false)
    await logout()
    announce('You have signed out.')
    navigate('/')
  }

  const links = [
    { to: '/trains', label: t('nav.book') },
    { to: '/track', label: t('nav.track'), live: true },
    { to: '/fastpass', label: t('nav.fastpass') },
    { to: signedIn ? '/dashboard' : '/login', label: t('nav.journeys') },
    { to: '/help', label: t('nav.help') },
  ]
  const isAdmin = user?.roles.some((r) => r === 'ADMIN' || r === 'SUPPORT')
  const activeNav = links.find((l) => location.pathname === l.to || location.pathname.startsWith(`${l.to}/`))?.to ?? ''

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? 'border-b border-line header-scrolled' : 'bg-transparent'}`}
      style={scrolled ? { boxShadow: '0 18px 40px -30px rgb(0 0 0 / .9)' } : undefined}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-5 focus:py-3 focus:font-semibold focus:text-on-brand"
      >
        {t('nav.skip')}
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:h-[68px]">
        <Logo />

        <nav aria-label="Main" className="hidden items-center lg:flex">
          <AnimatedBackground
            defaultValue={activeNav}
            className="rounded-full bg-raised"
            transition={{ type: 'spring', bounce: 0.2, duration: 0.3 }}
            enableHover
          >
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} data-id={l.to} className="top-link" end={l.to === '/'}>
                {l.label}
                {l.live && <span className="live-dot ml-2" aria-hidden="true" />}
              </NavLink>
            ))}
          </AnimatedBackground>
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenAccessibility}
            className="btn btn-secondary hidden min-h-[38px] gap-2 border-transparent bg-transparent px-2.5 text-[13px] sm:inline-flex"
            aria-label={t('nav.accessibility')}
            aria-haspopup="dialog"
            title={t('nav.accessibility')}
          >
            <AccessibleIcon />
            <span className="hidden xl:inline">{t('nav.accessibility')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenVoice}
            className="btn btn-secondary min-h-[38px] w-[38px] border-transparent bg-transparent px-0"
            aria-label={t('nav.voice')}
            aria-haspopup="dialog"
            title={t('nav.voice')}
          >
            <MicIcon />
          </button>

          {signedIn ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                className="btn btn-secondary min-h-[38px] gap-2 px-2.5 sm:px-3"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-xs font-extrabold text-on-brand" aria-hidden="true">
                  {(user?.fullName?.[0] ?? 'R').toUpperCase()}
                </span>
                <span className="hidden max-w-[9rem] truncate text-sm md:inline">{user?.fullName.split(' ')[0]}</span>
                <span className="sr-only">Account menu</span>
              </button>
              {accountOpen && (
                <div role="menu" aria-label="Account" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
                  <p className="px-3 py-2 text-xs text-muted">{user?.email}</p>
                  <div className="divider mb-1" />
                  <MenuLink to="/dashboard" label="My journeys" icon={<RouteIcon />} />
                  <MenuLink to="/fastpass" label="FastPass plans" icon={<BoltIcon />} />
                  <MenuLink to="/notifications" label="Notifications" icon={<MapPinIcon />} />
                  {isAdmin && <MenuLink to="/admin" label="Administration" icon={<TicketIcon />} />}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={signOut}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-raised"
                  >
                    <UserGlyph /> {t('nav.signout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link to="/login" className="btn btn-secondary min-h-[38px] px-3.5 text-[13px]">{t('nav.signin')}</Link>
              <UiverseButton to="/register" size="sm">{t('nav.createAccount')}</UiverseButton>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="btn btn-secondary min-h-[40px] w-[40px] px-0 lg:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {/* Reading progress, a quiet signal of place within the page. */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-transparent">
        <div className="h-full progress-fill transition-[width] duration-150" style={{ width: `${progress}%` }} />
      </div>

      {menuOpen && (
      <dialog
        ref={mobileDialog}
        aria-labelledby="mobile-menu-title"
        onClose={() => setMenuOpen(false)}
        onClick={(e) => { if (e.target === mobileDialog.current) setMenuOpen(false) }}
        className="m-0 h-[100dvh] max-h-none w-full max-w-none border-0 bg-page p-0 text-ink backdrop:bg-black/70 lg:hidden"
      >
        <div className="flex h-full flex-col overflow-y-auto px-5 pb-10 pt-5">
          <div className="flex items-center justify-between">
            <Logo />
            <button
              type="button"
              className="btn btn-secondary min-h-[44px] w-[44px] px-0"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
            >
              <CloseIcon />
            </button>
          </div>
          <h2 id="mobile-menu-title" className="sr-only">Menu</h2>

          <nav aria-label="Main, mobile" className="mt-8">
            <ul className="space-y-1">
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    className="flex min-h-[56px] items-center justify-between rounded-2xl px-4 text-lg font-semibold text-ink hover:bg-raised"
                    onClick={() => setMenuOpen(false)}
                  >
                    {l.label}
                    {l.live ? <span className="live-dot" aria-hidden="true" /> : <ArrowRightIcon />}
                  </NavLink>
                </li>
              ))}
              {isAdmin && (
                <li>
                  <NavLink to="/admin" className="flex min-h-[56px] items-center justify-between rounded-2xl px-4 text-lg font-semibold text-ink hover:bg-raised">
                    Administration <ArrowRightIcon />
                  </NavLink>
                </li>
              )}
            </ul>
          </nav>

          <div className="my-6 divider" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-secondary text-sm" onClick={() => { setMenuOpen(false); onOpenAccessibility() }} aria-haspopup="dialog">
              <AccessibleIcon /> {t('nav.accessibility')}
            </button>
            <button type="button" className="btn btn-secondary text-sm" onClick={() => { setMenuOpen(false); onOpenVoice() }} aria-haspopup="dialog">
              <MicIcon /> {t('nav.voice')}
            </button>
          </div>

          <div className="mt-6">
            {signedIn ? (
              <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
                <p className="text-sm text-muted">Signed in as <span className="font-semibold text-ink">{user?.fullName}</span></p>
                <div className="flex flex-wrap gap-2">
                  <Link to="/dashboard" className="btn btn-primary flex-1" onClick={() => setMenuOpen(false)}>My journeys</Link>
                  <button type="button" className="btn btn-secondary" onClick={signOut}>{t('nav.signout')}</button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <UiverseButton to="/register" size="md" className="w-full" onClick={() => setMenuOpen(false)}>{t('nav.createAccount')}</UiverseButton>
                <Link to="/login" className="btn btn-secondary w-full" onClick={() => setMenuOpen(false)}>{t('nav.signin')}</Link>
              </div>
            )}
          </div>
          <p className="mt-auto pt-8 text-xs text-muted">{t('footer.tagline')}</p>
        </div>
      </dialog>
      )}
    </header>
  )
}

function MenuLink({ to, label, icon }: { to: string; label: string; icon: React.ReactNode }) {
  return (
    <Link to={to} role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-raised">
      {icon} {label}
    </Link>
  )
}
