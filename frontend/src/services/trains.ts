import type { SearchResponse, Station, TrainDetail, TrainSchedule } from '../types/api'
import { get } from './api'

export interface SearchParams {
  from: string
  to: string
  date: string
  travelClass?: string
  departFrom?: string
  departTo?: string
  sort?: string
}

export const searchStations = (q: string) => get<Station[]>(`/api/v1/stations/search?q=${encodeURIComponent(q)}`)

export function searchTrains(p: SearchParams) {
  const qs = new URLSearchParams({ from: p.from, to: p.to, date: p.date })
  if (p.travelClass) qs.set('travelClass', p.travelClass)
  if (p.departFrom && p.departTo) { qs.set('departFrom', p.departFrom); qs.set('departTo', p.departTo) }
  if (p.sort) qs.set('sort', p.sort)
  return get<SearchResponse>(`/api/v1/trains/search?${qs}`)
}

export const getTrain = (id: string) => get<TrainDetail>(`/api/v1/trains/${id}`)
export const getSchedule = (id: string) => get<TrainSchedule>(`/api/v1/trains/${id}/schedule`)
