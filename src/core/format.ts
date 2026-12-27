import { formatDate, formatFullDate, parseDate } from './date.ts'
import type { Interval } from './read-presets.ts'

export type ValueFormat = 'number' | 'compact' | 'percent' | 'duration' | `currency:${string}`
export type XFormat = ValueFormat | 'year' | 'date'

export type Formatter = {
  /** Exact enough to quote: tooltips, tables, summaries. */
  full: (value: number) => string
  /** Short: labels on marks. */
  short: (value: number) => string
  /** Axis ticks that are multiples of `step` and at most `max` in size. */
  ticks: (step: number, max: number) => (value: number) => string
}

const formats = new Map<string, Intl.NumberFormat>()

function print(value: number, locale: string, options: Intl.NumberFormatOptions): string {
  const key = locale + JSON.stringify(options)
  let format = formats.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    formats.set(key, format)
  }
  return format.format(value === 0 ? 0 : value)
}

const units = [
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
] as const

/** Decimals needed to tell multiples of `step` apart. */
const decimals = (step: number) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9))

/** Seconds as days to milliseconds: at most `parts` units, or whatever multiples of `step` need. */
function printDuration(
  seconds: number,
  locale: string,
  { parts = 4, step }: { parts?: number; step?: number },
): string {
  const unit = (value: number, name: string, digits = 0) =>
    print(value, locale, {
      style: 'unit',
      unit: name,
      unitDisplay: 'narrow',
      maximumFractionDigits: digits,
    })
  const size = Math.abs(seconds)
  const sign = seconds < 0 ? '-' : ''
  if (size === 0) return unit(0, 'second')
  if (size < 1) {
    const digits = size < 0.01 ? 2 : size < 0.1 ? 1 : 0
    return sign + unit(size * 1000, 'millisecond', step ? decimals(step * 1000) : digits)
  }
  if (size < 60) return sign + unit(size, 'second', step ? decimals(step) : size < 10 ? 2 : 1)

  const first = units.findIndex(([, length]) => size >= length)
  const shown = units.slice(first, step ? undefined : first + parts)
  const digits = step ? decimals(step) : 0
  // Counts in whole numbers of the last decimal, so that nothing is lost in between.
  const scale = 10 ** digits
  const smallest = step ? 1 : shown.at(-1)![1]
  let rest = Math.round((size * scale) / smallest) * smallest
  const text: string[] = []
  for (const [name, length] of shown) {
    const count = name === 'second' ? rest / scale : Math.floor(rest / (length * scale))
    rest -= count * length * scale
    if (count > 0) text.push(unit(count, name, digits))
  }
  return sign + text.join(' ')
}

const HUGE = 1e15
const TINY = 1e-6

export function createFormatter(format: Exclude<XFormat, 'date'>, locale: string): Formatter {
  if (format === 'year') return { full: String, short: String, ticks: () => String }
  if (format === 'duration') {
    return {
      full: (value) => printDuration(value, locale, {}),
      short: (value) => printDuration(value, locale, { parts: 2 }),
      ticks: (step) => (value) => printDuration(value, locale, { step }),
    }
  }
  const currency = format.startsWith('currency:') ? format.slice(9) : undefined
  const percent = format === 'percent'
  const style: Intl.NumberFormatOptions = currency
    ? { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }
    : percent
      ? { style: 'percent' }
      : {}
  const digits = (options: Intl.NumberFormatOptions) => (value: number) =>
    print(value, locale, { ...style, ...options })
  const power = digits({ notation: 'scientific', maximumSignificantDigits: 4 })
  const scientific = (value: number) => (value === 0 ? plain(0) : power(value))
  const compact = digits({ notation: 'compact', maximumSignificantDigits: 3 })
  const small = digits({ maximumSignificantDigits: 3 })
  const plain = digits(
    currency ? { trailingZeroDisplay: 'stripIfInteger' } : { maximumFractionDigits: 2 },
  )
  const smallest = currency || percent ? 0.01 : 1

  const full = (value: number) => {
    const size = Math.abs(value)
    if (size >= HUGE || size < TINY) return scientific(value)
    if (format === 'compact') return compact(value)
    return size < smallest ? small(value) : plain(value)
  }
  return {
    full,
    short(value) {
      const size = Math.abs(value)
      if (size >= HUGE) return scientific(value)
      if (percent) return small(value)
      if (size >= 10_000) return compact(value)
      return size >= 100 ? digits({ maximumFractionDigits: 0 })(value) : full(value)
    },
    ticks(step, max) {
      const significant = Math.floor(Math.log10(max) + 1e-9) - Math.floor(Math.log10(step) + 1e-9)
      const maximumSignificantDigits = Math.min(21, Math.max(1, significant + 1))
      if (max >= HUGE || max < TINY) {
        const power = digits({ notation: 'scientific', maximumSignificantDigits })
        return (value) => (value === 0 ? plain(0) : power(value))
      }
      if (currency && step < 1) {
        const places = Math.max(2, decimals(step))
        return digits({ minimumFractionDigits: places, maximumFractionDigits: places })
      }
      return digits({
        maximumSignificantDigits,
        ...(max >= 10_000 && !percent && { notation: 'compact' }),
      })
    },
  }
}

/** The change from `previous`: relative where that has a meaning, else the difference. */
export function formatChange(
  value: number,
  previous: number,
  format: ValueFormat,
  locale: string,
  pointsUnit: string,
): string {
  const difference = value - previous
  const sign = difference > 0 ? '+' : difference < 0 ? '−' : ''
  const size = Math.abs(difference)
  if (format === 'percent') {
    return `${sign}${createFormatter('number', locale).full(Number((size * 100).toPrecision(12)))} ${pointsUnit}`
  }
  if (previous <= 0 || value < 0) return sign + createFormatter(format, locale).full(size)
  const ratio = size / previous
  const digits =
    ratio >= 0.001 ? { maximumFractionDigits: ratio < 1 ? 1 : 0 } : { maximumSignificantDigits: 1 }
  return sign + print(ratio, locale, { style: 'percent', ...digits })
}

/** E.g. 3 days. */
export const formatPeriods = (count: number, interval: Interval, locale: string): string =>
  print(count, locale, { style: 'unit', unit: interval, unitDisplay: 'long' })

export const formatShare = (part: number, whole: number, locale: string): string =>
  createFormatter('percent', locale).short(part / whole)

export const areYears = (x: readonly (string | number)[]): boolean =>
  x.every((value) => typeof value === 'number' && value % 1 === 0 && value >= 1900 && value <= 2100)

/** Shorter texts for a list of x values: dates without a year that all of them share. */
export function createLabelFormatter(
  x: readonly (string | number)[],
  locale: string,
): (value: string | number) => string {
  const dates = x.map((value) => (typeof value === 'string' ? parseDate(value) : null))
  const years = new Set(dates.map((date) => date && new Date(date.time).getUTCFullYear()))
  if (years.size !== 1 || dates.some((date) => date?.precision !== 'day')) {
    return createXFormatter(x, undefined, locale)
  }
  return (value) =>
    formatDate(parseDate(String(value))!.time, locale, { month: 'short', day: 'numeric' })
}

/** Shows an x value in full. */
export function createXFormatter(
  x: readonly (string | number)[],
  format: XFormat | undefined,
  locale: string,
): (value: string | number) => string {
  const years = areYears(x)
  const numbers = createFormatter(!format || format === 'date' ? 'number' : format, locale)
  return (value) => {
    if (typeof value === 'number') {
      if (format === 'date') return formatFullDate(value, 'time', locale)
      return years && !format ? String(value) : numbers.full(value)
    }
    const date = parseDate(value)
    return date ? formatFullDate(date.time, date.precision, locale) : value
  }
}
