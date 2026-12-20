import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../store/auth'

/** Hides pages from people without the role. The server enforces the same rule, so this is only a courtesy. */
export function RequireRole({ roles }: { roles: string[] }) {
  const user = useAuth((s) => s.user)
  if (!user || !user.roles.some((r) => roles.includes(r))) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">You do not have access to this page</h1>
        <p className="mt-3 text-muted">This area is for RailNova staff.</p>
        <Link to="/" className="btn btn-primary mt-8">Go to the home page</Link>
      </div>
    )
  }
  return <Outlet />
}
