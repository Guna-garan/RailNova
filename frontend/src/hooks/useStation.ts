import { useQuery } from '@tanstack/react-query'
import { searchStations } from '../services/trains'
import type { Station } from '../types/api'

/** Looks up a station by its code. Returns undefined while loading and null if it does not exist. */
export function useStation(code: string): Station | null | undefined {
  const { data, isPending, isError } = useQuery({
    queryKey: ['station', code],
    queryFn: async () => (await searchStations(code)).find((s) => s.code === code) ?? null,
    enabled: Boolean(code),
  })
  if (!code) return null
  if (isPending && !isError) return undefined
  return data ?? null
}
