import { extent } from 'd3-array'
import { clock, DAY, formatDate, HOUR, MINUTE, monthIndex, type DatePrecision } from './date.ts'
import { areYears, createFormatter, type XFormat } from './format.ts'
import { type Measure, truncate } from './measure.ts'
import { niceStep } from './scale.ts'
import type { ResolvedX, XValue } from './x.ts'

export type Tick = {
  /** Pixels along the axis: the mark's place and the center of its label. */
  at: number
  center: number
  label: string
}

const GAP = 10

type Item = { at: number; label: string }

/** Centers labels on their marks inside [0, length]; null when two would touch. */
function place(items: Item[], length: number, measure: Measure): Tick[] | null {
  const ticks: Tick[] = []
  let end = -Infinity
  for (const { at, label } of items) {
    const half = measure(label) / 2
    const center = Math.min(Math.max(at, half), Math.max(half, length - half))
    if (center - half < end + GAP) return null
    ticks.push({ at, center, label })
    end = center + half
  }
  return ticks
}

/** Spares measuring labels that cannot fit even without any text. */
const tooMany = (count: number, length: number) => count * GAP > length + GAP

/** Every nth item, with the smallest n that fits. */
function thin(items: Item[], length: number, measure: Measure): Tick[] {
  const least = Math.max(1, Math.floor((items.length * GAP) / length))
  for (let every = least; every < items.length; every++) {
    const ticks = place(
      items.filter((_, index) => index % every === 0),
      length,
      measure,
    )
    if (ticks) return ticks
  }
  return items.length > 0 ? (place(items.slice(0, 1), length, measure) ?? []) : []
}

export function numberTicks(
  positions: number[],
  labels: string[],
  length: number,
  measure: Measure,
): Tick[] {
  return thin(
    positions.map((at, index) => ({ at, label: labels[index]! })),
    length,
    measure,
  )
}

const MIN_CATEGORY_WIDTH = 44

/** Category names: whole if they fit, else shortened, else only some of them. */
export function categoryTicks(
  positions: number[],
  labels: string[],
  slot: number,
  length: number,
  measure: Measure,
): Tick[] {
  const items = positions.map((at, index) => ({ at, label: labels[index]! }))
  const whole = place(items, length, measure)
  if (whole) return whole
  const shortened = (every: number): Item[] => {
    const shown = items.filter((_, index) => index % every === 0)
    const inset = Math.min(shown[0]!.at, length - shown.at(-1)!.at)
    // A name at the edge of the plot moves inwards, which leaves less room for its neighbor.
    const room = every * slot - GAP
    const shared = shown.length > 2 ? ((inset + room) * 2) / 3 : inset + room / 2
    const width = Math.min(room, Math.max(2 * inset, shared))
    return shown.map(({ at, label }) => ({ at, label: truncate(label, width, measure) }))
  }
  /** Whether names can be told apart: most of them if all are shown, else all that are. */
  const isClear = (shown: Item[]) => {
    const { size } = new Set(shown.map(({ label }) => label))
    return shown.length === items.length ? size > shown.length / 2 : size === shown.length
  }
  const least = Math.max(1, Math.ceil(MIN_CATEGORY_WIDTH / slot))
  let shown = items.length > 0 ? shortened(least) : []
  for (let every = least; every < items.length && !isClear(shown); every++) {
    const fewer = shortened(every)
    if (isClear(fewer)) shown = fewer
  }
  return thin(shown, length, measure)
}

type Size = 'time' | 'day' | 'month' | 'year'
type Level = { size: Size; period: (time: number) => number }

const spans = (size: Size, length: number, start = 0): Level => ({
  size,
  period: (time) => Math.floor((time - start) / length),
})
const months = (size: Size, count: number): Level => ({
  size,
  period: (time) => Math.floor(monthIndex(time) / count),
})

const MONDAY = 4 * DAY

const levels: Level[] = [
  spans('time', 1),
  ...[5, 15, 30].map((n) => spans('time', n * MINUTE)),
  ...[1, 3, 6, 12].map((n) => spans('time', n * HOUR)),
  spans('day', DAY),
  spans('day', 2 * DAY),
  spans('day', 7 * DAY, MONDAY),
  spans('day', 14 * DAY, MONDAY),
  ...[1, 3, 6].map((n) => months('month', n)),
  ...[1, 2, 5, 10, 25, 50, 100].map((n) => months('year', n * 12)),
]

const hidden: Record<DatePrecision, Size[]> = { time: [], day: ['time'], month: ['time', 'day'] }

/**
 * Labels the first data point of each period, for the shortest period whose labels fit.
 * Labels therefore always belong to a point.
 */
export function dateTicks(
  times: number[],
  positions: number[],
  precision: DatePrecision,
  length: number,
  locale: string,
  measure: Measure,
): Tick[] {
  if (times.length === 0) return []
  const yearOf = (time: number) => new Date(time).getUTCFullYear()
  const dayOf = (time: number) => Math.floor(time / DAY)
  const severalYears = yearOf(times[0]!) !== yearOf(times.at(-1)!)

  const label = (time: number, before: number | undefined, size: Size): string => {
    const newYear = before === undefined || yearOf(before) !== yearOf(time)
    const newDay = before === undefined || dayOf(before) !== dayOf(time)
    if (size === 'year') return formatDate(time, locale, { year: 'numeric' })
    if (size === 'time' && !newDay) {
      return formatDate(time, locale, clock(time))
    }
    return formatDate(time, locale, {
      month: 'short',
      ...(size !== 'month' && { day: 'numeric' }),
      ...(severalYears && newYear && { year: 'numeric' }),
    })
  }
  const itemsAt = (indexes: number[], size: Size): Item[] =>
    indexes.map((index, order) => {
      const before = order > 0 ? times[indexes[order - 1]!] : undefined
      return { at: positions[index]!, label: label(times[index]!, before, size) }
    })

  /** Where a period gives only a label or two, every nth point says more. */
  const moreTicks = (ticks: Tick[]): Tick[] => {
    const all = times.map((_, index) => index)
    for (let every = 2; every < times.length / 2; every++) {
      const indexes = all.filter((index) => index % every === 0)
      const more = place(itemsAt(indexes, precision === 'month' ? 'month' : 'day'), length, measure)
      if (more) return more.length > ticks.length ? more : ticks
    }
    return ticks
  }

  let coarsest: Item[] = []
  for (const { size, period } of levels) {
    if (hidden[precision].includes(size)) continue
    const starts = times.flatMap((time, index) =>
      index === 0 || period(time) !== period(times[index - 1]!) ? [index] : [],
    )
    if (tooMany(starts.length, length) && size !== 'year') continue
    coarsest = itemsAt(starts, size)
    const ticks = place(coarsest, length, measure)
    if (ticks && (ticks.length > 2 || precision === 'time')) return ticks
    if (ticks) return moreTicks(ticks)
    // The first point usually lies inside a period, so its label may give way.
    const inside = period(times[0]! - 1) === period(times[0]!)
    const rest =
      inside && starts.length > 2 && place(itemsAt(starts.slice(1), size), length, measure)
    if (rest) return rest
  }
  return thin(coarsest, length, measure)
}

/** Labels along the points of an x: dates by their periods, categories by their names. */
export function xTicks({
  x,
  resolved: { kind, at, precision },
  formatX,
  along,
  slot,
  length,
  locale,
  measure,
}: {
  x: readonly XValue[]
  resolved: ResolvedX
  formatX: (value: XValue) => string
  along: number[]
  slot: number
  length: number
  locale: string
  measure: Measure
}): Tick[] {
  if (kind === 'time') return dateTicks(at, along, precision, length, locale, measure)
  if (kind === 'number') return numberTicks(along, x.map(formatX), length, measure)
  return categoryTicks(along, x.map(formatX), slot, length, measure)
}

/** Round numbers between the lowest and the highest x. */
export function roundTicks({
  x,
  format = 'number',
  place: placeOf,
  length,
  locale,
  measure,
}: {
  x: readonly number[]
  format: XFormat | undefined
  /** Pixel of a number along the axis. */
  place: (value: number) => number
  length: number
  locale: string
  measure: Measure
}): Tick[] {
  const [low = 0, high = 0] = extent(x)
  const xFormat = format === 'date' ? 'number' : format
  const step = Math.max(
    x.every(Number.isInteger) ? 1 : 0,
    niceStep(low, high, Math.max(2, length / 80), xFormat),
  )
  const from = Math.ceil(low / step - 1e-9)
  const to = Math.floor(high / step + 1e-9)
  const ticks = Array.from({ length: to - from + 1 }, (_, index) => (from + index) * step)
  const label = areYears(x)
    ? String
    : createFormatter(xFormat, locale).ticks(step, Math.max(Math.abs(low), Math.abs(high)))
  return numberTicks(ticks.map(placeOf), ticks.map(label), length, measure)
}
