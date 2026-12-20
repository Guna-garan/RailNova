import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { unreadCount } from '../services/notifications'
import { useAuth } from '../store/auth'

/** A link to notifications. The number is also in the link's name, so it is not only a coloured badge. */
export function NotificationBell() {
  const signedIn = useAuth((s) => s.status === 'signedIn')
  const q = useQuery({ queryKey: ['notifications-count'], queryFn: unreadCount, enabled: signedIn, refetchInterval: 60000, retry: false })
  if (!signedIn) return null
  const n = q.data?.unread ?? 0
  return (
    <Link to="/notifications" className="btn btn-secondary relative px-4" aria-label={n > 0 ? `Notifications, ${n} unread` : 'Notifications'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
      {n > 0 && <span aria-hidden="true" className="ml-2 rounded-full bg-brand px-2 text-sm font-bold text-on-brand">{n}</span>}
    </Link>
  )
}
