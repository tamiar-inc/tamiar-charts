import { barWidth, markBox } from '../core/geometry.ts'
import type { Rect, SeriesLayout } from '../core/layout.ts'
import { colors, type Mark, type Style, TARGET_WIDTH } from '../core/marks.ts'
import type { SeriesModel } from '../core/series.ts'
import { thin } from '../core/thin.ts'
import type { MarksOf } from './line-marks.ts'

const RADIUS = 2

export const barMarks: MarksOf = (model, layout) =>
  barWidth(model, layout.slot) < 1 ? denseBars(model, layout) : wideBars(model, layout)

const isNegative = (model: SeriesModel, order: number, index: number) => {
  const span = model.series[order]!.spans[index]
  return !!span && span[1] < span[0]
}

const barStyles = (model: SeriesModel, order: number, index: number): Style[] => {
  const { color, name, firstIncomplete } = model.series[order]!
  if (index < firstIncomplete) return [{ fill: color, series: name }]
  return [
    { fill: color, opacity: 0.2, series: name },
    { stroke: color, dash: [3, 3], series: name },
  ]
}

function wideBars(model: SeriesModel, layout: SeriesLayout): Mark[] {
  const { series, options } = model
  const { horizontal } = layout
  const width = barWidth(model, layout.slot)
  // A hairline between neighbors, as long as the bars are wide enough to spare it.
  const gap = width >= 4 && (options.stacked || series.length > 1) ? 1 : 0
  const outermost = (index: number, negative: boolean) =>
    series.findLastIndex(
      ({ values }, order) => values[index] && isNegative(model, order, index) === negative,
    )

  return series.flatMap((item, order) => {
    const bars = item.values.flatMap((_, index): Mark[] => {
      const box = markBox(model, layout, order, index)
      if (!box) return []
      const negative = isNegative(model, order, index)
      const rounded = width >= 6 && (!options.stacked || outermost(index, negative) === order)
      const shape = {
        kind: 'box' as const,
        ...trim(box, gap, options.stacked, horizontal, negative),
        ...(rounded && { radii: endRadii(horizontal, negative) }),
      }
      return barStyles(model, order, index).map((style) => ({ ...shape, ...style }))
    })
    const targets = (item.previous ?? []).flatMap((value, index): Mark[] => {
      if (value === null) return []
      const start = layout.at[index]! - (width * series.length) / 2 + order * width
      return [targetMark(layout, start, width, layout.value(value), item.name)]
    })
    return [...bars, ...targets]
  })
}

const targetMark = (
  { horizontal }: SeriesLayout,
  start: number,
  width: number,
  at: number,
  series: string,
): Mark => ({
  kind: 'box',
  ...(horizontal
    ? { x: at - TARGET_WIDTH / 2, y: start, width: TARGET_WIDTH, height: width }
    : { x: start, y: at - TARGET_WIDTH / 2, width, height: TARGET_WIDTH }),
  sharp: true,
  fill: colors.text,
  series,
})

/** Takes the gap off the sides, or in a stack off the base. */
function trim(
  { x, y, width, height }: Rect,
  gap: number,
  stacked: boolean,
  horizontal: boolean,
  negative: boolean,
): Rect {
  if (!stacked) {
    return horizontal
      ? { x, y: y + gap / 2, width, height: height - gap }
      : { x: x + gap / 2, y, width: width - gap, height }
  }
  const base = (horizontal ? width : height) > 3 ? gap : 0
  return horizontal
    ? { x: negative ? x : x + base, y, width: width - base, height }
    : { x, y: negative ? y + base : y, width, height: height - base }
}

function endRadii(horizontal: boolean, negative: boolean): number[] {
  if (horizontal) return negative ? [RADIUS, 0, 0, RADIUS] : [0, RADIUS, RADIUS, 0]
  return negative ? [0, 0, RADIUS, RADIUS] : [RADIUS, RADIUS, 0, 0]
}

/** Bars thinner than a pixel: in each pixel column the longest one up and down, per series or stack. */
function denseBars(model: SeriesModel, layout: SeriesLayout): Mark[] {
  const { series, options } = model
  const { horizontal, at } = layout
  const width = barWidth(model, layout.slot)
  const column = (order: number, index: number) => {
    const place = options.stacked ? 0 : (order - (series.length - 1) / 2) * width
    return Math.floor(at[index]! + place)
  }
  const inColumn = (box: Rect, start: number): Mark => ({
    kind: 'box',
    ...box,
    ...(horizontal ? { y: start, height: 1 } : { x: start, width: 1 }),
    sharp: true,
  })

  const longest = new Map<number, { index: number; size: number }>()
  series.forEach(({ spans }, order) => {
    spans.forEach((span, index) => {
      if (!span) return
      const side = isNegative(model, order, index) ? 1 : 0
      const group = options.stacked ? 0 : order
      const key = (column(order, index) * 2 + side) * series.length + group
      const size = Math.abs(span[1])
      if (size > (longest.get(key)?.size ?? 0)) longest.set(key, { index, size })
    })
  })
  // The longest first, so that every shorter one stays visible in front of it.
  const bars = [...longest]
    .toSorted(([, a], [, b]) => b.size - a.size)
    .flatMap(([key, { index }]) => {
      const negative = Math.floor(key / series.length) % 2 !== 0
      const orders = options.stacked ? series.keys() : [key % series.length]
      return [...orders].flatMap((order) => {
        const box = markBox(model, layout, order, index)
        if (!box || isNegative(model, order, index) !== negative) return []
        const shape = inColumn(box, column(order, index))
        return barStyles(model, order, index).map((style) => ({ ...shape, ...style }))
      })
    })
  const targets = series.flatMap(({ previous, name }, order) => {
    if (!previous) return []
    const y = previous.map((value) => (value === null ? NaN : layout.value(value)))
    return thin(at, y).flatMap((index) =>
      Number.isNaN(y[index]) ? [] : [targetMark(layout, column(order, index), 1, y[index]!, name)],
    )
  })
  return [...bars, ...targets]
}
