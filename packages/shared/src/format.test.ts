import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TIME_ZONE,
  formatDate,
  formatDateLong,
  formatDateTime,
  formatNumber,
  formatTime,
} from './format'

// Intl inserts non-breaking spaces in some Spanish outputs. Normalize them so
// assertions stay readable while still checking the rendered text.
const normalize = (value: string) => value.replace(/\u00a0/g, ' ')

describe('formatDate', () => {
  it('formats instants as dd/MM/yyyy in Bolivia time', () => {
    expect(formatDate('2026-12-15T17:17:00.000Z')).toBe('15/12/2026')
  })

  it('uses the Bolivia calendar day, not the UTC day', () => {
    // 02:30 UTC is still 22:30 on the previous day in La Paz (UTC-4).
    expect(formatDate('2026-12-16T02:30:00.000Z')).toBe('15/12/2026')
  })

  it('accepts Date objects and timestamps', () => {
    const date = new Date('2026-12-15T17:17:00.000Z')
    expect(formatDate(date)).toBe('15/12/2026')
    expect(formatDate(date.getTime())).toBe('15/12/2026')
  })

  it('returns an empty string for missing or invalid values', () => {
    expect(formatDate(null)).toBe('')
    expect(formatDate(undefined)).toBe('')
    expect(formatDate('')).toBe('')
    expect(formatDate('not-a-date')).toBe('')
  })

  it('allows overriding the time zone', () => {
    expect(formatDate('2026-12-16T02:30:00.000Z', { timeZone: 'UTC' })).toBe('16/12/2026')
  })
})

describe('formatDateTime', () => {
  it('formats date and a 12-hour clock', () => {
    expect(normalize(formatDateTime('2026-12-15T17:17:00.000Z'))).toBe('15/12/2026, 1:17 p. m.')
  })

  it('uses the Bolivia time zone by default', () => {
    expect(DEFAULT_TIME_ZONE).toBe('America/La_Paz')
    expect(normalize(formatDateTime('2026-12-16T02:30:00.000Z'))).toBe('15/12/2026, 10:30 p. m.')
  })

  it('returns an empty string for invalid values', () => {
    expect(formatDateTime('nope')).toBe('')
  })
})

describe('formatTime', () => {
  it('formats only the time', () => {
    expect(normalize(formatTime('2026-12-15T17:17:00.000Z'))).toBe('1:17 p. m.')
  })
})

describe('formatDateLong', () => {
  it('formats a long Spanish date', () => {
    expect(formatDateLong('2026-12-15T17:17:00.000Z')).toBe('15 de diciembre de 2026')
  })
})

describe('formatNumber', () => {
  it('uses Bolivian grouping and decimal separators', () => {
    expect(formatNumber(1234.5)).toBe('1.234,5')
    expect(formatNumber(1234.5, { maximumFractionDigits: 2 })).toBe('1.234,5')
  })

  it('supports explicit Intl options', () => {
    expect(formatNumber(0.256, { style: 'percent', maximumFractionDigits: 0 })).toBe('26%')
  })
})
