export type DatePrecision = 'month' | 'day' | 'time'
export type ParsedDate = { time: number; precision: DatePrecision }

const iso =
  /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?)?$/

/**
 * Reads an ISO date as written: the time zone offset is ignored, so a label never shifts to
 * another day. Times are UTC milliseconds and must be formatted in UTC.
 */
export function parseDate(text: string): ParsedDate | null {
  const match = iso.exec(text)
  if (!match) return null
  const [year, month, day, hour, minute, second] = match
    .slice(1)
    .map((part) => (part === undefined ? undefined : Number(part)))
  const date = new Date(0)
  date.setUTCFullYear(year!, month! - 1, day ?? 1)
  if (date.getUTCMonth() !== month! - 1 || date.getUTCDate() !== (day ?? 1)) return null
  if ((hour ?? 0) > 23 || (minute ?? 0) > 59 || (second ?? 0) > 59) return null
  date.setUTCHours(hour ?? 0, minute ?? 0, second ?? 0)
  const precision = day === undefined ? 'month' : hour === undefined ? 'day' : 'time'
  return { time: date.getTime(), precision }
}

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

export const monthIndex = (time: number): number => {
  const date = new Date(time)
  return date.getUTCFullYear() * 12 + date.getUTCMonth()
}

const formats = new Map<string, Intl.DateTimeFormat>()

export function formatDate(
  time: number,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const key = locale + JSON.stringify(options)
  let format = formats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
    formats.set(key, format)
  }
  return format.format(time)
}

export function formatFullDate(time: number, precision: DatePrecision, locale: string): string {
  return formatDate(time, locale, {
    year: 'numeric',
    month: 'short',
    ...(precision !== 'month' && { day: 'numeric' }),
    ...(precision === 'time' && { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  })
}
