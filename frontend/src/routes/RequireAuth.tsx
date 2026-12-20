import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../store/auth'

export function RequireAuth() {
  const status = useAuth((s) => s.status)
  const location = useLocation()
  if (status === 'loading') {
    return (
      <div role="status" aria-label="Loading your account" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <span className="sr-only">Loading your account.</span>
        <div className="skeleton h-10 w-56" />
        <div className="skeleton mt-6 h-40 w-full" />
      </div>
    )
  }
  // Keep the query string too, so people return to exactly the booking they were making.
  if (status === 'signedOut') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}
