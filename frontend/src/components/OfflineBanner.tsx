import { useT } from '../i18n/useT'
import { useOffline } from '../offline/status'

/** Says plainly when the connection is gone and when information on screen is a saved copy. */
export function OfflineBanner() {
  const t = useT()
  const { online, cachedAt } = useOffline()
  if (online && cachedAt === null) return null
  const time = cachedAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(cachedAt)) : ''
  return (
    <div role="status" className="border-y-2 border-warn bg-raised px-4 py-3 text-center">
      {!online && <p className="font-semibold">{t('offline.banner')} <span className="font-normal text-muted">{t('offline.needs')}</span></p>}
      {cachedAt !== null && <p>{t('offline.cached', { time })}</p>}
    </div>
  )
}
