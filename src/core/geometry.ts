import type { Rect, SeriesLayout } from './layout.ts'
import type { SeriesModel } from './series.ts'

const MAX_BAR = 56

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

const outside = (value: number, start: number, size: number) =>
  Math.max(start - value, 0, value - start - size)

export function findMark(
  model: SeriesModel,
  layout: SeriesLayout,
  x: number,
  y: number,
): Active | null {
  const along = layout.horizontal ? y : x
  let index = -1
  let nearest = Infinity
  layout.at.forEach((place, at) => {
    const distance = Math.abs(place - along)
    if (distance < nearest) {
      nearest = distance
      index = at
    }
  })
  if (index < 0 || model.series.length === 0) return null

  let series = 0
  nearest = Infinity
  model.series.forEach((_, order) => {
    const box = markBox(model, layout, order, index)
    if (!box) return
    const distance = Math.hypot(outside(x, box.x, box.width), outside(y, box.y, box.height))
    if (distance < nearest) {
      nearest = distance
      series = order
    }
  })
  return { index, series }
}

/** Arrow keys move along x and between the series. */
export function moveMark(
  model: SeriesModel,
  active: Active | null,
  key: string,
  horizontal: boolean,
): Active | null {
  const last = model.x.length - 1
  const series = model.series.length
  if (last < 0 || series === 0) return null
  const [back, next, up, down] = horizontal
    ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
    : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  if (![back, next, up, down, 'Home', 'End'].includes(key)) return null
  if (!active) return { index: key === 'End' ? last : 0, series: 0 }
  const { index } = active
  switch (key) {
    case back:
      return { ...active, index: Math.max(0, index - 1) }
    case next:
      return { ...active, index: Math.min(last, index + 1) }
    case up:
      return { index, series: (active.series + series - 1) % series }
    case down:
      return { index, series: (active.series + 1) % series }
    default:
      return { ...active, index: key === 'Home' ? 0 : last }
  }
}
