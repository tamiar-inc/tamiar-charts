export type DatePrecision = 'month' | 'day' | 'time'
export type ParsedDate = { time: number; precision: DatePrecision }

const iso =
  /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|[+-]\d{2}:?\d{2})?)?)?$/

/**
 * Reads an ISO date as written: the time zone offset is ignored, so a label never shifts to
 * another day. Times are UTC milliseconds and must be formatted in UTC.
 */
export function parseDate(text: string): ParsedDate | null {
  const match = iso.exec(text)
  if (!match) return null
  const [year, month, day, hour, minute, second, fraction] = match
    .slice(1)
    .map((part, index) =>
      part === undefined ? undefined : Number(index === 6 ? part.slice(0, 3).padEnd(3, '0') : part),
    )
  const date = new Date(0)
  date.setUTCFullYear(year!, month! - 1, day ?? 1)
  if (date.getUTCMonth() !== month! - 1 || date.getUTCDate() !== (day ?? 1)) return null
  if ((hour ?? 0) > 23 || (minute ?? 0) > 59 || (second ?? 0) > 59) return null
  date.setUTCHours(hour ?? 0, minute ?? 0, second ?? 0, fraction ?? 0)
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

/** Hours and minutes, and seconds only where the time has some. */
export const clock = (time: number): Intl.DateTimeFormatOptions => ({
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  ...(time % MINUTE !== 0 && { second: '2-digit' }),
  ...(time % 1000 !== 0 && { fractionalSecondDigits: 3 }),
})

export function formatFullDate(time: number, precision: DatePrecision, locale: string): string {
  return formatDate(time, locale, {
    year: 'numeric',
    month: 'short',
    ...(precision !== 'month' && { day: 'numeric' }),
    ...(precision === 'time' && clock(time)),
  })
}
