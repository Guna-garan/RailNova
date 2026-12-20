import type { Tracking, TrainLookup, LiveBoard } from '../types/api'
import { get } from './api'

export const getTracking = (trainId: string) => get<Tracking>(`/api/v1/tracking/trains/${trainId}`)
export const lookupTrains = (q: string) => get<TrainLookup[]>(`/api/v1/trains/lookup?q=${encodeURIComponent(q)}`)
/** The network-wide board: every train running now, newest position first. */
export const getLiveBoard = (limit = 8) => get<LiveBoard>(`/api/v1/tracking/live?limit=${limit}`)
