import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { announce } from '../components/Announcer'
import { usePageTitle } from '../hooks/usePageTitle'
import { listNotifications, markAllRead, markRead } from '../services/notifications'

const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

export function NotificationsPage() {
  usePageTitle('Notifications')
  const client = useQueryClient()
  const q = useQuery({ queryKey: ['notifications'], queryFn: listNotifications, retry: false })
  const refresh = () => { void client.invalidateQueries({ queryKey: ['notifications'] }); void client.invalidateQueries({ queryKey: ['notifications-count'] }) }
  const one = useMutation({ mutationFn: markRead, onSuccess: () => { refresh(); announce('Marked as read.') } })
  const all = useMutation({ mutationFn: markAllRead, onSuccess: () => { refresh(); announce('All notifications marked as read.') } })
  const unread = q.data?.items.filter((n) => !n.read).length ?? 0

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Notifications</h1>
      <p className="mt-2 text-lg text-muted">Updates about your bookings, payments, refunds and journeys.</p>
      {q.isPending && <div className="skeleton mt-6 h-24" role="status" aria-label="Loading notifications" />}
      {q.isError && <p className="card mt-6 text-muted">We could not load your notifications. Please try again.</p>}
      {q.data && q.data.items.length === 0 && <p className="card mt-6 text-muted">You have no notifications yet.</p>}
      {q.data && q.data.items.length > 0 && (
        <>
          <button type="button" className="btn btn-secondary mt-6" disabled={unread === 0 || all.isPending} onClick={() => all.mutate()}>Mark all as read</button>
          <ul className="mt-6 space-y-4">
            {q.data.items.map((n) => (
              <li key={n.id} className={`card ${n.read ? '' : 'border-2 border-brand'}`}>
                <h2 className="text-lg font-bold">{!n.read && <span className="mr-2 rounded-full bg-brand px-2 py-0.5 text-sm text-on-brand">Unread</span>}{n.title}</h2>
                <p className="mt-1">{n.body}</p>
                <p className="mt-1 text-sm text-muted">{when(n.createdAt)}</p>
                {!n.read && <button type="button" className="btn btn-secondary mt-3" onClick={() => one.mutate(n.id)}>Mark as read<span className="sr-only">: {n.title}</span></button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
