import { assignColors } from './color.ts'
import { createFormatter, createXFormatter, type Formatter } from './format.ts'
import type { SeriesOptions, Value } from './read.ts'
import type { ChartText } from './text.ts'
import type { ResolvedX, XValue } from './x.ts'

export type SeriesData = {
  name: string
  /** The name as it is shown. */
  label: string
  color: string
  /** Place in the palette and marker order. */
  slot: number
  values: Value[]
  previous: Value[] | null
  /** What each mark covers on the value axis: from its base to its end. */
  spans: ([number, number] | null)[]
  /** Index of its first value whose period has not ended. */
  firstIncomplete: number
}

export type SeriesModel = {
  options: SeriesOptions
  /** As given in the spec, in drawing order. */
  x: XValue[]
  resolved: ResolvedX
  formatX: (value: XValue) => string
  /** Shorter, for the axis. */
  labelX: (value: XValue) => string
  series: SeriesData[]
  /** Sum per x of the values there are; only for stacked charts. */
  totals: Value[] | null
  format: Formatter
  notes: string[]
}

/** For an axis that counts up in both directions. */
const sizes = (format: Formatter): Formatter => ({
  ...format,
  short: (value) => format.short(Math.abs(value)),
  ticks(step, max) {
    const print = format.ticks(step, max)
    return (value) => print(Math.abs(value))
  },
})

function runningTotal(values: Value[]): Value[] {
  let sum = 0
  return values.map((value) => (value === null ? null : (sum += value)))
}

/** Whether a total leaves out a value. What has not arrived yet is not known to be missing. */
function hasHole(options: SeriesOptions, order: number[], loading: boolean): boolean {
  const isHole = (value: Value | undefined) => value === null || (value === undefined && !loading)
  const rows = options.series.map(({ values }) => order.map((index) => values[index]))
  if (options.stacked) {
    return order.some((_, at) => {
      const column = rows.map((row) => row[at])
      return column.some(isHole) && column.some((value) => typeof value === 'number')
    })
  }
  if (!options.cumulative) return false
  return rows.some((row) => {
    const last = row.findLastIndex((value) => typeof value === 'number')
    return row.slice(0, Math.max(0, last)).some(isHole)
  })
}

export function createSeriesModel(
  options: SeriesOptions,
  locale: string,
  text: ChartText,
  loading: boolean,
): SeriesModel {
  const given = options.resolved
  const order = options.x.map((_, index) => index)
  if (given.kind !== 'category') order.sort((a, b) => given.at[a]! - given.at[b]!)
  const x = order.map((index) => options.x[index]!)
  const resolved = { ...given, at: order.map((index) => given.at[index]!) }
  const pick = (values: Value[]): Value[] => {
    const sorted = order.map((index) => values[index] ?? null)
    return options.cumulative ? runningTotal(sorted) : sorted
  }

  const paletted = assignColors(
    options.series.map(({ name }) => name),
    options.colors,
  )
  const above = x.map(() => 0)
  const below = x.map(() => 0)
  const series = options.series.map((item, index): SeriesData => {
    const values = pick(item.values)
    const spans = values.map((value, at): [number, number] | null => {
      if (value === null) return null
      if (options.stacked) {
        const size = item.below ? -value : value
        const side = size < 0 ? below : above
        const base = side[at]!
        side[at] = base + size
        return [base, base + size]
      }
      return options.type === 'bar' || options.type === 'area' ? [0, value] : [value, value]
    })
    return {
      name: item.name,
      label: item.label ?? item.name,
      ...paletted[index]!,
      values,
      previous: item.previous ? pick(item.previous) : null,
      spans,
      firstIncomplete:
        item.incomplete === undefined
          ? Math.max(0, x.length - options.incomplete)
          : values.findLastIndex((value) => value !== null) + 1 - item.incomplete,
    }
  })

  const totals = options.stacked
    ? x.map((_, at) =>
        series.some((item) => item.values[at] !== null) ? above[at]! + below[at]! : null,
      )
    : null

  const notes: string[] = []
  if (!loading) {
    for (const item of options.series) {
      for (const values of [item.values, item.previous]) {
        if (values && values.length !== x.length) {
          notes.push(text.partial(item.label ?? item.name, values.length, x.length))
        }
      }
    }
  }

  if (hasHole(options, order, loading)) notes.push(text.missingInTotal)

  const format = createFormatter(options.format, locale)
  const formatX = createXFormatter(x, options.xFormat, locale)
  return {
    options,
    x,
    resolved,
    formatX,
    labelX: formatX,
    series,
    totals,
    format: series.some((_, index) => options.series[index]!.below) ? sizes(format) : format,
    notes,
  }
}

/** Whether any series has a value to draw. */
export const hasValues = (model: SeriesModel): boolean =>
  model.series.some((item) => item.values.some((value) => value !== null))
