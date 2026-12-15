import { DEFAULT_LOCALE } from './money'

/**
 * Presentation-only formatters. Every screen must use these helpers instead of
 * building its own Intl instances so dates and money stay consistent across the
 * POS and the storefront.
 */
export const DEFAULT_TIME_ZONE = 'America/La_Paz'

export type DateInput = string | number | Date | null | undefined

export interface DateFormatOptions {
  locale?: string
  timeZone?: string
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function getFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}:${JSON.stringify(options)}`
  const cached = formatterCache.get(key)
  if (cached) return cached

  const formatter = new Intl.DateTimeFormat(locale, options)
  formatterCache.set(key, formatter)
  return formatter
}

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function resolveOptions(options: DateFormatOptions): {
  locale: string
  timeZone: string
} {
  return {
    locale: options.locale ?? DEFAULT_LOCALE,
    timeZone: options.timeZone ?? DEFAULT_TIME_ZONE,
  }
}

/** dd/MM/yyyy in Bolivia time, for example `15/12/2026`. */
export function formatDate(value: DateInput, options: DateFormatOptions = {}): string {
  const date = toDate(value)
  if (!date) return ''

  const { locale, timeZone } = resolveOptions(options)
  return getFormatter(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone,
  }).format(date)
}

/** dd/MM/yyyy with a 12-hour clock, for example `15/12/2026, 1:17 p. m.`. */
export function formatDateTime(value: DateInput, options: DateFormatOptions = {}): string {
  const date = toDate(value)
  if (!date) return ''

  const { locale, timeZone } = resolveOptions(options)
  return getFormatter(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date)
}

/** 12-hour clock, for example `1:17 p. m.`. */
export function formatTime(value: DateInput, options: DateFormatOptions = {}): string {
  const date = toDate(value)
  if (!date) return ''

  const { locale, timeZone } = resolveOptions(options)
  return getFormatter(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date)
}

/** Long date, for example `15 de diciembre de 2026`. */
export function formatDateLong(value: DateInput, options: DateFormatOptions = {}): string {
  const date = toDate(value)
  if (!date) return ''

  const { locale, timeZone } = resolveOptions(options)
  return getFormatter(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
  }).format(date)
}

export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
  locale: string = DEFAULT_LOCALE,
): string {
  return new Intl.NumberFormat(locale, options).format(value)
}
