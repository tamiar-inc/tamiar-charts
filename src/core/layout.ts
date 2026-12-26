import { areYears, createFormatter } from './format.ts'
import { categoryTicks, dateTicks, numberTicks, type Tick } from './ticks.ts'
import { DAY, monthIndex } from './date.ts'
import { type Measure, truncate } from './measure.ts'
import { niceStep, seriesScale, type ValueScale } from './scale.ts'
import type { SeriesModel } from './series.ts'
import type { ResolvedX } from './x.ts'

export type Rect = { x: number; y: number; width: number; height: number }

export type ReferenceMark = {
  /** The line runs up and down instead of across. */
  upright: boolean
  at: number
  label: string
  /** Where the label ends; null when there is no room and the note has to say it. */
  text: { x: number; y: number } | null
  note: string
}

export type DataLabelMark = {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  label: string
}

export type SeriesLayout = {
  width: number
  height: number
  plot: Rect
  horizontal: boolean
  /** Pixel of each x along its axis, and the space each one has. */
  at: number[]
  slot: number
  scale: ValueScale | null
  /** The end of a truncated axis that is closer to zero. */
  tear: { at: number; label: string; below: boolean } | null
  /** Pixel of a value along the value axis. */
  value: (value: number) => number
  valueTicks: Tick[]
  xTicks: Tick[]
  /** Names of the axes: over the axis at the side, and under the one at the bottom. */
  topLabel: string
  bottomLabel: string
  references: ReferenceMark[]
  /** On bars, and with the series name at both ends of a slope. */
  dataLabels: (DataLabelMark & { series: number })[]
}

export const LINE_HEIGHT = 16
const PAD = 10
const LABEL_GAP = 8

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** Even slots for bars; dates get a slot for every period, so that a missing one shows. */
export function barSlots({ kind, at }: ResolvedX): { slots: number[]; count: number } {
  const byIndex = { slots: at.map((_, index) => index), count: at.length }
  if (kind !== 'time' || at.length < 2) return byIndex
  const first = at[0]!
  const dayOfMonth = (time: number) => new Date(time).getUTCDate()
  const monthly =
    at.every((time) => (time - first) % DAY === 0) &&
    (at.every((time) => dayOfMonth(time) === dayOfMonth(first)) ||
      at.every((time) => dayOfMonth(time + DAY) === 1))
  const steps = at.map((time) => (monthly ? monthIndex(time) - monthIndex(first) : time - first))
  const unit = steps.reduce(gcd, 0)
  const slots = steps.map((step) => step / unit)
  const count = slots.at(-1)! + 1
  return Number.isFinite(count) && count <= at.length * 3 ? { slots, count } : byIndex
}

/** Pixel of any place on x, between the data points around it. */
function interpolate(at: number[], pixels: number[], target: number): number {
  const next = at.findIndex((value) => value >= target)
  if (next <= 0) return pixels[Math.max(0, next)]!
  const share = (target - at[next - 1]!) / (at[next]! - at[next - 1]!)
  return pixels[next - 1]! + share * (pixels[next]! - pixels[next - 1]!)
}

/** Moves label centers apart, as little as needed, within [low, high]. */
export function spread(centers: number[], size: number, low: number, high: number): number[] {
  const order = centers.map((_, index) => index).sort((a, b) => centers[a]! - centers[b]!)
  const placed = [...centers]
  let end = low
  for (const index of order) {
    placed[index] = Math.max(placed[index]!, end)
    end = placed[index]! + size
  }
  end = high
  for (const index of order.toReversed()) {
    placed[index] = Math.min(placed[index]!, end)
    end = placed[index]! - size
  }
  return placed
}

/** A slope with few series names them at the line ends instead of in a legend and an axis. */
export const isDirect = ({ options, series }: SeriesModel): boolean =>
  options.type === 'slope' && series.length <= 8

export function layoutSeries(
  model: SeriesModel,
  width: number,
  height: number,
  measure: Measure,
  locale: string,
): SeriesLayout {
  const { options, resolved, x, formatX, series, format } = model
  const { horizontal } = options
  const direct = isDirect(model)
  const widest = (labels: string[]) =>
    labels.reduce((most, label) => Math.max(most, measure(label)), 0)

  const [topLabel, bottomLabel] = horizontal
    ? [options.xLabel, options.yLabel]
    : [options.yLabel, options.xLabel]
  const top =
    PAD + (topLabel ? LINE_HEIGHT + 4 : 0) + (options.references.length > 0 ? LINE_HEIGHT : 0)
  const bottom = height - 24 - (bottomLabel ? LINE_HEIGHT : 0)

  const [space, spacing] = horizontal ? [width, 90] : [bottom - top, 44]
  const tickCount = Math.floor(space / spacing)
  const scale = seriesScale(model, Math.min(8, Math.max(space < spacing ? 1 : 2, tickCount)))
  const valueLabels = scale
    ? scale.ticks.map(format.ticks(scale.step, Math.max(...scale.domain.map(Math.abs))))
    : []

  const endNames = (index: number) =>
    series.map(({ name, values }) => {
      const value = values[index] ?? null
      if (value === null) return ''
      const named = index === 1 || (values[1] ?? null) === null
      return named ? `${format.short(value)} ${name}` : format.short(value)
    })
  const names = horizontal
    ? x.map((value) => truncate(formatX(value), width * 0.38, measure))
    : resolved.kind === 'category'
      ? x.map(formatX)
      : []
  let left = scale ? widest(valueLabels) : 32
  let right = PAD
  if (direct) {
    left = Math.min(widest(endNames(0)), width * 0.4)
    right = Math.min(widest(endNames(1)), width * 0.4) + LABEL_GAP
  } else if (horizontal) {
    left = widest(names)
  }
  left += LABEL_GAP
  const plot: Rect = {
    x: left,
    y: top,
    width: Math.max(1, width - left - right),
    height: Math.max(1, bottom - top),
  }

  // Along x.
  const [xStart, xLength] = horizontal ? [plot.y, plot.height] : [plot.x, plot.width]
  const { slots, count } = barSlots(resolved)
  const even = options.type === 'bar' || resolved.kind === 'category'
  const slot = xLength / Math.max(1, even ? count : resolved.at.length)
  const first = resolved.at[0] ?? 0
  const range = (resolved.at.at(-1) ?? 0) - first
  const inset = Math.min(8, xLength / 4)
  const along = resolved.at.map((position, index) => {
    if (direct) return index * xLength
    if (even) return (slots[index]! + 0.5) * slot
    if (range === 0) return xLength / 2
    return inset + ((position - first) / range) * (xLength - 2 * inset)
  })
  const at = along.map((position) => position + xStart)
  const xTicks = (
    horizontal
      ? numberTicks(along, names, xLength, () => LINE_HEIGHT - 8)
      : resolved.kind === 'time'
        ? dateTicks(resolved.at, along, resolved.precision, xLength, locale, measure)
        : resolved.kind === 'number'
          ? scaleTicks()
          : categoryTicks(along, names, slot, xLength, measure)
  ).map((tick) => ({ ...tick, at: tick.at + xStart, center: tick.center + xStart }))

  /** Round numbers between the first and the last x. */
  function scaleTicks(): Tick[] {
    if (range === 0) return numberTicks(along, x.map(formatX), xLength, measure)
    const xFormat = options.xFormat && options.xFormat !== 'date' ? options.xFormat : 'number'
    const step = Math.max(
      resolved.at.every(Number.isInteger) ? 1 : 0,
      niceStep(first, first + range, Math.max(2, xLength / 80), xFormat),
    )
    const from = Math.ceil(first / step - 1e-9)
    const to = Math.floor((first + range) / step + 1e-9)
    const ticks = Array.from({ length: to - from + 1 }, (_, index) => (from + index) * step)
    const label = areYears(options.x)
      ? String
      : createFormatter(xFormat, locale).ticks(
          step,
          Math.max(Math.abs(first), Math.abs(first + range)),
        )
    return numberTicks(
      ticks.map((tick) => interpolate(resolved.at, along, tick)),
      ticks.map(label),
      xLength,
      measure,
    )
  }

  // Along the values. Bars keep room for the labels at their ends.
  const roomy = horizontal ? slot >= LINE_HEIGHT - 2 : slot > 4
  const labeled = roomy && options.type === 'bar' && series.length === 1 && !series[0]!.previous
  const labels = labeled
    ? series[0]!.values.map((value) => (value === null ? '' : format.short(value)))
    : []
  const showLabels = labeled && (horizontal || widest(labels) <= slot - 4)
  const room = (negative: boolean) => {
    if (
      !showLabels ||
      !series[0]!.values.some((value) => value !== null && value < 0 === negative)
    ) {
      return 0
    }
    return horizontal ? widest(labels) + LABEL_GAP : LINE_HEIGHT
  }
  const startRoom = room(true)
  const [low, high] = scale?.domain ?? [0, 1]
  const inner = Math.max(1, (horizontal ? plot.width : plot.height) - startRoom - room(false))
  const value = (number: number): number => {
    const share = startRoom + ((number - low) / (high - low)) * inner
    return horizontal ? plot.x + share : plot.y + plot.height - share
  }
  const valueTicks: Tick[] = horizontal
    ? numberTicks(
        scale?.ticks.map((tick) => value(tick) - plot.x) ?? [],
        valueLabels,
        plot.width,
        measure,
      ).map((tick) => ({ ...tick, at: tick.at + plot.x, center: tick.center + plot.x }))
    : (scale?.ticks ?? [])
        .map((tick, index) => ({
          at: value(tick),
          center: value(tick),
          label: valueLabels[index]!,
        }))
        // A very low plot has no room for every label.
        .filter((_, index, { length }) => index % Math.ceil((14 * length) / plot.height) === 0)

  let dataLabels: SeriesLayout['dataLabels'] = []
  if (showLabels) {
    dataLabels = series[0]!.values.flatMap((number, index): SeriesLayout['dataLabels'] => {
      if (number === null) return []
      const end = value(number)
      const place = at[index]!
      const label = labels[index]!
      return horizontal
        ? [
            {
              series: 0,
              x: end + (number < 0 ? -5 : 5),
              y: place + 4,
              anchor: number < 0 ? 'end' : 'start',
              label,
            },
          ]
        : [{ series: 0, x: place, y: end + (number < 0 ? 13 : -5), anchor: 'middle', label }]
    })
  } else if (direct && scale) {
    dataLabels = at.flatMap((x, index) => {
      const shown = series.flatMap((item, order) =>
        (item.values[index] ?? null) === null ? [] : [{ order, y: value(item.values[index]!) }],
      )
      const ys = spread(
        shown.map(({ y }) => y),
        14,
        plot.y,
        plot.y + plot.height,
      )
      const texts = endNames(index)
      return shown.map(({ order }, row) => ({
        series: order,
        x: x + (index === 0 ? -LABEL_GAP : LABEL_GAP),
        y: ys[row]! + 4,
        anchor: index === 0 ? ('end' as const) : ('start' as const),
        label: truncate(texts[order]!, (index === 0 ? left : right) - LABEL_GAP + 1, measure),
      }))
    })
  }

  return {
    width,
    height,
    plot,
    horizontal,
    at,
    slot,
    scale,
    tear: scale?.truncated
      ? low > 0
        ? { at: value(low), label: valueLabels[0]!, below: true }
        : { at: value(high), label: valueLabels.at(-1)!, below: false }
      : null,
    value,
    valueTicks: direct ? [] : valueTicks,
    topLabel: truncate(topLabel ?? '', width, measure),
    bottomLabel: truncate(bottomLabel ?? '', width, measure),
    xTicks,
    references: scale ? layoutReferences(model, plot, at, value, dataLabels, measure) : [],
    dataLabels,
  }
}

function layoutReferences(
  { options, resolved, format, formatX }: SeriesModel,
  plot: Rect,
  pixels: number[],
  value: (value: number) => number,
  dataLabels: DataLabelMark[],
  measure: Measure,
): ReferenceMark[] {
  const taken = dataLabels.map(({ x, y, anchor, label }) => {
    const size = measure(label)
    const start = anchor === 'start' ? x : anchor === 'end' ? x - size : x - size / 2
    return { start, end: start + size, y }
  })
  /** Slides a label left past the others on its line; null when it would leave the plot. */
  const free = (wanted: number, y: number, size: number, least: number): number | null => {
    let end = wanted
    for (const other of taken.toSorted((a, b) => b.end - a.end)) {
      const sameLine = Math.abs(other.y - y) < LINE_HEIGHT - 2
      if (sameLine && end > other.start - LABEL_GAP && end - size < other.end + LABEL_GAP) {
        end = other.start - LABEL_GAP
      }
    }
    if (end < least || end - size < plot.x) return null
    taken.push({ start: end - size, end, y })
    return end
  }

  return options.references.flatMap((reference): ReferenceMark[] => {
    const position = reference.x === undefined ? null : resolved.locate(reference.x)
    if (reference.x !== undefined && position === null) return []
    const at =
      position === null ? value(reference.value!) : interpolate(resolved.at, pixels, position)
    const label =
      position === null ? `${reference.label} ${format.short(reference.value!)}` : reference.label
    const size = measure(label)
    const right = plot.x + plot.width
    const upright = (position !== null) !== options.horizontal
    const y = (upright ? plot.y : at) - 5
    const end = upright ? Math.min(Math.max(at + size / 2, plot.x + size), right) : right
    // A label on top of its line has to stay there.
    const x = free(end, y, size, upright ? at - LABEL_GAP : 0)
    const note = position === null ? label : `${label} ${formatX(reference.x!)}`
    return [{ upright, at, label, text: x === null ? null : { x, y }, note }]
  })
}
