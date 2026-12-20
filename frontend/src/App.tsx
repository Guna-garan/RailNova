import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AccessibilitySync } from './components/AccessibilitySync'
import { ErrorBoundary } from './components/ErrorBoundary'
import { LoadingScreen } from './components/LoadingScreen'
import { AppLayout } from './layouts/AppLayout'
import { AdminPage } from './pages/AdminPage'
import { BookingDetailPage } from './pages/BookingDetailPage'
import { BookPage } from './pages/BookPage'
import { DashboardPage } from './pages/DashboardPage'
import { FastPassListPage } from './pages/FastPassListPage'
import { FastPassNewPage } from './pages/FastPassNewPage'
import { FastPassPage } from './pages/FastPassPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { HelpPage } from './pages/HelpPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { PayPage } from './pages/PayPage'
import { PlatformPage } from './pages/PlatformPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SearchPage } from './pages/SearchPage'
import { TicketPage } from './pages/TicketPage'
import { TrackPage } from './pages/TrackPage'
import { TrackSearchPage } from './pages/TrackSearchPage'
import { TrainDetailPage } from './pages/TrainDetailPage'
import { UnreservedPage } from './pages/UnreservedPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'
import { RequireAuth } from './routes/RequireAuth'
import { RequireRole } from './routes/RequireRole'
import { useT } from './i18n/useT'
import { watchConnection } from './offline/status'
import { queryClient } from './services/queryClient'
import { getLiveBoard } from './services/tracking'
import { useAuth } from './store/auth'

export function AppRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="trains" element={<SearchPage />} />
            <Route path="trains/:id" element={<TrainDetailPage />} />
            <Route path="track" element={<TrackSearchPage />} />
            <Route path="track/:trainId" element={<TrackPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="verify-email" element={<VerifyEmailPage />} />
            <Route element={<RequireAuth />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="book" element={<BookPage />} />
              <Route path="unreserved" element={<UnreservedPage />} />
              <Route path="platform" element={<PlatformPage />} />
              <Route path="pay/:bookingId" element={<PayPage />} />
              <Route path="tickets/:bookingId" element={<TicketPage />} />
              <Route path="fastpass" element={<FastPassListPage />} />
              <Route path="fastpass/new" element={<FastPassNewPage />} />
              <Route path="fastpass/:id" element={<FastPassPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route element={<RequireRole roles={['ADMIN', 'SUPPORT']} />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
              <Route path="bookings/:id" element={<BookingDetailPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </QueryClientProvider>
  )
}

export default function App() {
  const restore = useAuth((s) => s.restore)
  const authStatus = useAuth((s) => s.status)
  const t = useT()
  useEffect(() => {
    void restore()
    // Warm up the live board query while the initial loading screen is visible
    void queryClient.prefetchQuery({ queryKey: ['live-board', 6], queryFn: () => getLiveBoard(6), staleTime: 10_000 })
  }, [restore])
  useEffect(() => watchConnection(queryClient, (k) => t(k)), [t])
  const ready = authStatus !== 'loading'
  return (
    <>
      <AccessibilitySync />
      <LoadingScreen ready={ready} />
      <div className={ready ? 'landing-stage landing-enter-3d' : 'landing-stage opacity-0'}>
        <AppRoutes />
      </div>
    </>
  )
}
