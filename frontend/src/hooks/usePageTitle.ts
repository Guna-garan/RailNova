import { useEffect } from 'react'

export function usePageTitle(title: string) {
  useEffect(() => { document.title = title === 'Home' ? 'RailNova: One Journey. Infinite Possibilities.' : `${title} - RailNova` }, [title])
}
