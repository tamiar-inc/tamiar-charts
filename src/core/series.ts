import { max } from 'd3-array'
import { drawnColor } from './color.ts'
import { createFormatter, createXFormatter, type Formatter } from './format.ts'
import type { SeriesOptions, Value } from './read.ts'
import type { ChartText } from './text.ts'
import { type ResolvedX, resolveX, type XValue } from './x.ts'

export type SeriesData = {
  name: string
  color: string
  /** Place in the palette and marker order. */
  slot: number
  values: Value[]
  previous: Value[] | null
  /** What each mark covers on the value axis: from its base to its end. */
  spans: ([number, number] | null)[]
}

export type SeriesModel = {
  options: SeriesOptions
  /** As given in the spec, in drawing order. */
  x: XValue[]
  resolved: ResolvedX
  xNames: string[]
  formatX: (value: XValue) => string
  series: SeriesData[]
  /** Index of the first x whose period has not ended. */
  firstIncomplete: number
  /** Sum per x of the values there are; only for stacked charts. */
  totals: Value[] | null
  /** Largest number of values any series has. */
  arrived: number
  format: Formatter
  notes: string[]
}

export const PALETTE_SIZE = 8

const paletteColor = (slot: number) => `var(--tc-c${slot <= PALETTE_SIZE ? slot : '-other'})`

/** A palette place per series: pinned ones as asked, the others the free ones in order. */
function assignSlots({ series, colors }: SeriesOptions): number[] {
  const pinned = new Set(series.map((item) => colors[item.name]))
  let next = 0
  return series.map(({ name }) => {
    const color = colors[name]
    if (typeof color === 'number') return color
    do next++
    while (pinned.has(next))
    return next
  })
}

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
  const given = resolveX(options.type, options.x, options.xFormat)
  const order = options.x.map((_, index) => index)
  if (given.kind !== 'category') order.sort((a, b) => given.at[a]! - given.at[b]!)
  const x = order.map((index) => options.x[index]!)
  const pick = (values: Value[]): Value[] => {
    const sorted = order.map((index) => values[index] ?? null)
    return options.cumulative ? runningTotal(sorted) : sorted
  }

  const slots = assignSlots(options)
  const above = x.map(() => 0)
  const below = x.map(() => 0)
  const series = options.series.map((item, index): SeriesData => {
    const values = pick(item.values)
    const color = options.colors[item.name]
    const slot = slots[index]!
    const spans = values.map((value, at): [number, number] | null => {
      if (value === null) return null
      if (options.stacked) {
        const side = value < 0 ? below : above
        const base = side[at]!
        side[at] = base + value
        return [base, base + value]
      }
      return options.type === 'bar' || options.type === 'area' ? [0, value] : [value, value]
    })
    return {
      name: item.name,
      color: typeof color === 'string' ? drawnColor(color) : paletteColor(slot),
      slot,
      values,
      previous: item.previous ? pick(item.previous) : null,
      spans,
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
          notes.push(text.partial(item.name, values.length, x.length))
        }
      }
    }
  }

  if (hasHole(options, order, loading)) notes.push(text.missingInTotal)

  const formatX = createXFormatter(x, options.xFormat, locale)
  return {
    options,
    x,
    resolved: resolveX(options.type, x, options.xFormat),
    xNames: x.map(formatX),
    formatX,
    series,
    firstIncomplete: Math.max(0, x.length - options.incomplete),
    totals,
    arrived: max(options.series, (item) => item.values.length) ?? 0,
    format: createFormatter(options.format, locale),
    notes,
  }
}

/** Whether any series has a value to draw. */
export const hasValues = (model: SeriesModel): boolean =>
  model.series.some((item) => item.values.some((value) => value !== null))
