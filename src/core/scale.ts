import { tickStep } from 'd3-array'
import type { ValueFormat, XFormat } from './format.ts'
import type { Value } from './read.ts'
import { hasValues, type SeriesModel } from './series.ts'

export type ValueScale = {
  domain: [number, number]
  ticks: number[]
  step: number
  /** The axis does not start at zero, which must be visible. */
  truncated: boolean
}

const durationSteps = [1, 2, 5, 10, 15, 30]
  .flatMap((n) => [n, n * 60])
  .concat([1, 2, 3, 6, 12].map((n) => n * 3600))
  .sort((a, b) => a - b)

export function niceStep(low: number, high: number, count: number, format: XFormat): number {
  const step = tickStep(low, high, count)
  if (format !== 'duration' || step < 1) return step
  const wanted = (high - low) / count
  const nice = durationSteps.find((candidate) => candidate >= wanted)
  return nice ?? Math.max(1, tickStep(low / 86_400, high / 86_400, count)) * 86_400
}

/** Lines may leave zero out when their values lie close together far from it. */
const FLAT = 1 / 3

export function createValueScale(
  low: number,
  high: number,
  options: { count: number; format: ValueFormat; fromZero: boolean; integers: boolean },
): ValueScale {
  const truncated =
    !options.fromZero &&
    high > low &&
    (low > 0 || high < 0) &&
    high - low < FLAT * Math.max(Math.abs(low), Math.abs(high))
  let start = truncated ? low : Math.min(0, low)
  let end = truncated ? high : Math.max(0, high)
  if (start === end) end = 1

  let step = niceStep(start, end, options.count, options.format)
  if (options.integers) step = Math.max(1, step)
  // Keep lines off the edge that is not zero.
  const first = Math.floor(start / step + 1e-9)
  // Adding 0 turns -0 into 0.
  const last = Math.ceil(end / step - 1e-9) + 0
  start = first * step
  end = last * step
  const ticks = Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(15)),
  )
  return { domain: [start, end], ticks, step, truncated }
}

export function seriesScale(model: SeriesModel, count: number): ValueScale | null {
  if (!hasValues(model)) return null
  const { options, series } = model
  let low = Infinity
  let high = -Infinity
  let integers = options.format === 'number'
  const include = (value: Value | undefined) => {
    if (value == null) return
    low = Math.min(low, value)
    high = Math.max(high, value)
    integers &&= Number.isInteger(value)
  }
  for (const { spans, previous } of series) {
    for (const span of spans) span?.forEach(include)
    previous?.forEach(include)
  }
  for (const { value } of options.references) include(value)
  return createValueScale(low, high, {
    count,
    format: options.format,
    // Only a line can do without zero, and the angle of a slope would exaggerate.
    fromZero: options.type !== 'line' || options.cumulative,
    integers,
  })
}
