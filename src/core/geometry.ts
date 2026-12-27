import { bisectCenter } from 'd3-array'
import type { Rect, SeriesLayout } from './layout.ts'
import type { SeriesModel } from './series.ts'

const MAX_BAR = 56

/** Whole pixels that a length needs, however it was rounded. */
export const ceilPixels = (length: number): number => Math.ceil(length - 0.01)

/** Width of one bar, and where it starts relative to the middle of its slot. */
export function barWidth(model: SeriesModel, slot: number): number {
  const beside = model.options.stacked ? 1 : Math.max(1, model.series.length)
  return Math.min(MAX_BAR, (slot * (slot > 6 ? 0.76 : 1)) / beside)
}

/** The box a mark covers; without width for points and lines. */
export function markBox(
  model: SeriesModel,
  layout: SeriesLayout,
  series: number,
  index: number,
): Rect | null {
  const span = model.series[series]?.spans[index]
  const middle = layout.at[index]
  if (!span || middle === undefined) return null
  let start = middle
  let width = 0
  if (model.options.type === 'bar') {
    width = barWidth(model, layout.slot)
    start -= (model.options.stacked ? width : width * model.series.length) / 2
    if (!model.options.stacked) start += series * width
  }
  const from = layout.value(span[0])
  const to = layout.value(span[1])
  const low = Math.min(from, to)
  const size = Math.abs(from - to)
  return layout.horizontal
    ? { x: low, y: start, width: size, height: width }
    : { x: start, y: low, width, height: size }
}

/** The mark the reader is at: an x and one of the series there. */
export type Active = { index: number; series: number }

/** How far a place is from a stretch. */
const outside = (value: number, start: number, size: number) =>
  Math.max(start - value, 0, value - start - size)

export const distanceTo = (box: Rect, x: number, y: number): number =>
  Math.hypot(outside(x, box.x, box.width), outside(y, box.y, box.height))

export function findMark(
  model: SeriesModel,
  layout: SeriesLayout,
  x: number,
  y: number,
): Active | null {
  if (layout.at.length === 0 || model.series.length === 0) return null
  const index = bisectCenter(layout.at, layout.horizontal ? y : x)

  let series = 0
  let nearest = Infinity
  model.series.forEach((_, order) => {
    const box = markBox(model, layout, order, index)
    if (!box) return
    const distance = distanceTo(box, x, y)
    if (distance < nearest) {
      nearest = distance
      series = order
    }
  })
  return { index, series }
}

/** The arrow keys along what is read, back and on, and across it. */
export const arrowKeys = (isDown: boolean) =>
  isDown
    ? (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const)
    : (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const)

/** Arrow keys move along the marks and between the series, given how many marks each has. */
export function moveMark(
  counts: number[],
  active: Active | null,
  key: string,
  horizontal = false,
): Active | null {
  const series = counts.length
  const last = (counts[active?.series ?? 0] ?? 0) - 1
  if (last < 0) return null
  const [back, next, up, down] = arrowKeys(horizontal)
  if (!key.startsWith('Arrow') && key !== 'Home' && key !== 'End') return null
  if (!active) return { index: key === 'End' ? last : 0, series: 0 }
  const { index } = active
  const inSeries = (order: number) => {
    const count = counts[order]!
    return count > 0 ? { index: Math.min(index, count - 1), series: order } : active
  }
  switch (key) {
    case back:
      return { ...active, index: Math.max(0, index - 1) }
    case next:
      return { ...active, index: Math.min(last, index + 1) }
    case up:
      return inSeries((active.series + series - 1) % series)
    case down:
      return inSeries((active.series + 1) % series)
    default:
      return { ...active, index: key === 'Home' ? 0 : last }
  }
}
