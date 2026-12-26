import { extent } from 'd3-array'
import { type DatePrecision, parseDate } from './date.ts'
import type { XFormat } from './format.ts'

export type XValue = string | number

export type ResolvedX = {
  /** Dates and numbers are drawn at their distance and in order; categories as given. */
  kind: 'time' | 'number' | 'category'
  /** UTC milliseconds, the number itself, or the index of the category. */
  at: number[]
  precision: DatePrecision
  /** Where any value of x lies, or null when it is outside the data. */
  locate: (value: XValue) => number | null
}

export function resolveX(type: string, x: readonly XValue[], format?: XFormat): ResolvedX {
  const numbers = x.length > 0 && x.every((value) => typeof value === 'number')
  const dates = x.map((value) => (typeof value === 'string' ? parseDate(value) : null))
  const finest = (['time', 'day'] as const).find((name) =>
    dates.some((date) => date?.precision === name),
  )

  let kind: ResolvedX['kind'] = 'category'
  let at = x.map((_, index) => index)
  if (x.length > 0 && dates.every((date) => date !== null)) {
    kind = 'time'
    at = dates.map((date) => date.time)
  } else if (numbers && (format === 'date' || type === 'line' || type === 'area')) {
    kind = format === 'date' ? 'time' : 'number'
    at = x as number[]
  }

  const [first, last] = extent(at)
  return {
    kind,
    at,
    precision: numbers ? 'time' : (finest ?? 'month'),
    locate(value) {
      if (kind === 'category') {
        const index = x.indexOf(value)
        return index < 0 ? null : index
      }
      const position = typeof value === 'number' ? value : parseDate(value)?.time
      if (position === undefined || first === undefined) return null
      return position >= first && position <= last ? position : null
    },
  }
}
