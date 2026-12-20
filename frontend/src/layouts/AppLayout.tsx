import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AccessibilityDialog } from '../components/AccessibilityDialog'
import { Announcer } from '../components/Announcer'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { CompassIcon, HomeIcon, RouteIcon, TicketIcon, UserIcon } from '../components/Icons'
import { OfflineBanner } from '../components/OfflineBanner'
import { VoiceAssistant } from '../components/VoiceAssistant'
import { useT } from '../i18n/useT'
import { useAuth } from '../store/auth'

export function AppLayout() {
  const { status } = useAuth()
  const location = useLocation()
  const first = useRef(true)
  const [a11yOpen, setA11yOpen] = useState(false)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const t = useT()
  const signedIn = status === 'signedIn'

  // After navigating, move focus to the new page heading so screen reader users know where they are.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    const h1 = document.querySelector<HTMLElement>('main h1')
    if (h1) { h1.tabIndex = -1; h1.focus() }
  }, [location.pathname])

  return (
    <>
      <Header onOpenAccessibility={() => setA11yOpen(true)} onOpenVoice={() => setVoiceOpen(true)} />
      <OfflineBanner />

      <main id="main" tabIndex={-1} className="pb-24 md:pb-0">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>

      <Footer />

      <nav aria-label="Main, mobile" className="dock md:hidden">
        <NavLink to="/" end className="dock-link">
          <span className="dock-icon"><HomeIcon /></span>
          {t('dock.home')}
        </NavLink>
        <NavLink to="/trains" className="dock-link">
          <span className="dock-icon"><TicketIcon /></span>
          {t('dock.trains')}
        </NavLink>
        <NavLink to="/track" className="dock-link dock-live">
          <span className="dock-icon"><RouteIcon /></span>
          {t('dock.track')}
        </NavLink>
        <NavLink to="/fastpass" className="dock-link">
          <span className="dock-icon"><CompassIcon /></span>
          FastPass
        </NavLink>
        <NavLink to={signedIn ? '/dashboard' : '/login'} className="dock-link">
          <span className="dock-icon"><UserIcon /></span>
          {signedIn ? t('dock.journeys') : t('dock.signin')}
        </NavLink>
      </nav>
      <AccessibilityDialog open={a11yOpen} onClose={() => setA11yOpen(false)} />
      <VoiceAssistant open={voiceOpen} onClose={() => setVoiceOpen(false)} />
      <Announcer />
    </>
  )
}
