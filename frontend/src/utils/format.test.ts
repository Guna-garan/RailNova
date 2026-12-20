import { describe, expect, it } from 'vitest'
import { addDaysIso, formatDuration, formatInr, hourInIndia, parseIsoDate, popularJourneyDate, toIsoDate, todayInIndia } from './format'

describe('format helpers', () => {
  it('writes durations in words', () => {
    expect(formatDuration(450)).toBe('7 hours 30 minutes')
    expect(formatDuration(120)).toBe('2 hours')
    expect(formatDuration(45)).toBe('45 minutes')
  })
  it('formats rupees without decimals', () => {
    expect(formatInr(1234)).toBe('₹1,234')
  })
  it('round-trips dates without time zone shifts', () => {
    expect(toIsoDate(parseIsoDate('2030-03-01'))).toBe('2030-03-01')
  })
  it('adds days across month and year boundaries', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('uses India Standard Time for today and the hour', () => {
    // 18:30 UTC is 00:00 on the next day in India.
    const lateUtc = new Date('2026-12-15T18:30:00Z')
    expect(todayInIndia(lateUtc)).toBe('2026-12-16')
    expect(hourInIndia(lateUtc)).toBe(0)
    expect(todayInIndia(new Date('2026-12-15T12:00:00Z'))).toBe('2026-12-15')
    expect(hourInIndia(new Date('2026-12-15T12:00:00Z'))).toBe(17)
  })
  it('moves popular journeys to tomorrow after the evening cut-off', () => {
    expect(popularJourneyDate(new Date('2026-12-15T11:30:00Z'))).toBe('2026-12-15') // 17:00 IST
    expect(popularJourneyDate(new Date('2026-12-15T12:30:00Z'))).toBe('2026-12-16') // 18:00 IST
  })
})
