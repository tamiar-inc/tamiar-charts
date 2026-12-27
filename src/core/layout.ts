import { layoutAxes, type AxesLayout } from './axes.ts'
import { DAY, monthIndex } from './date.ts'
import { type Measure, truncate } from './measure.ts'
import {
  breakLines,
  LABEL_GAP,
  layoutReferences,
  LINE_HEIGHT,
  pastLines,
  type ReferenceMark,
  spreadNames,
} from './references.ts'
import { seriesScale } from './scale.ts'
import type { SeriesModel } from './series.ts'
import { type Tick, numberTicks, roundTicks, xTicks } from './ticks.ts'
import type { ResolvedX } from './x.ts'

export type Rect = { x: number; y: number; width: number; height: number }

export type DataLabelMark = {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  label: string
  /** Less important than the others. */
  quiet?: boolean
  /** The one number that matters most. */
  large?: boolean
  /** Name of the series that it steps back with. */
  series?: string
}

export type SeriesLayout = AxesLayout & {
  /** Pixel of each x along its axis, and the space each one has. */
  at: number[]
  slot: number
  xTicks: Tick[]
  references: ReferenceMark[]
  /** On bars, and with the series name at both ends of a slope. */
  dataLabels: DataLabelMark[]
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** The place of each value in a row of equal ones, and how many places there are. */
export type Slots = { slots: number[]; count: number }

/** Even slots for bars; dates get a slot for every period, so that a missing one shows. */
export function barSlots({ kind, at }: ResolvedX): Slots {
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

/** Values that keep their order: only of dates that ascend it is known that some are missing. */
export function inOrder(resolved: ResolvedX): ResolvedX {
  const isAscending = resolved.at.every((at, index) => index === 0 || at > resolved.at[index - 1]!)
  if (isAscending) return resolved
  return { ...resolved, kind: 'category', at: resolved.at.map((_, index) => index) }
}

/** Where the middle of each slot is along an axis, and how much space each has. */
export function placeSlots(resolved: ResolvedX, length: number): { slot: number; along: number[] } {
  const { slots, count } = barSlots(resolved)
  const slot = length / Math.max(1, count)
  return { slot, along: slots.map((place) => (place + 0.5) * slot) }
}

/** Pixel of any place on x, between the data points around it. */
export function interpolate(at: number[], pixels: number[], target: number): number {
  const next = at.findIndex((value) => value >= target)
  if (next <= 0) return pixels[Math.max(0, next)]!
  const share = (target - at[next - 1]!) / (at[next]! - at[next - 1]!)
  return pixels[next - 1]! + share * (pixels[next]! - pixels[next - 1]!)
}

/** A slope with few series names them at the line ends instead of in a legend and an axis. */
export const isDirect = ({ options, series }: SeriesModel): boolean =>
  options.type === 'slope' && series.length <= 8

/** Room for a value label at the end of a bar. */
const END_GAP = 5
const DIGIT_HEIGHT = 9

export function layoutSeries(
  model: SeriesModel,
  width: number,
  height: number,
  measure: Measure,
  locale: string,
): SeriesLayout {
  const { options, resolved, x, formatX, labelX, series, format } = model
  const { horizontal, references } = options
  const direct = isDirect(model)
  const widest = (labels: string[]) =>
    labels.reduce((most, label) => Math.max(most, measure(label)), 0)

  const endNames = (index: number) =>
    series.map(({ label, values }) => {
      const value = values[index] ?? null
      if (value === null) return ''
      const named = index === 1 || (values[1] ?? null) === null
      return named ? `${format.short(value)} ${label}` : format.short(value)
    })
  const endWidth = (index: number) => Math.min(widest(endNames(index)), width * 0.4)
  const names = horizontal ? x.map((value) => truncate(labelX(value), width * 0.38, measure)) : []

  // Bars keep room for the labels at their ends.
  const { slots, count } = barSlots(resolved)
  const even = options.type === 'bar' || resolved.kind === 'category'
  const slotIn = (plot: Rect) =>
    (horizontal ? plot.height : plot.width) / Math.max(1, even ? count : resolved.at.length)
  const ends = series[0]?.spans.map((span) => span && span[1]) ?? []
  const labeled = options.type === 'bar' && series.length === 1 && !series[0]!.previous
  const labels = labeled ? ends.map((end) => (end === null ? '' : format.short(end))) : []
  const showsLabels = (plot: Rect) => {
    const slot = slotIn(plot)
    if (!labeled || slot < (horizontal ? LINE_HEIGHT - 2 : 4)) return false
    return horizontal || widest(labels) <= slot - 4
  }

  const axes = layoutAxes({
    width,
    height,
    measure,
    horizontal,
    xLabel: options.xLabel,
    yLabel: options.yLabel,
    names: { references, horizontal, format, formatX },
    scaleFor: (count) => seriesScale(model, count),
    ...(direct ? { left: endWidth(0), right: endWidth(1) } : horizontal && { left: widest(names) }),
    room(plot) {
      const roomFor = (negative: boolean) => {
        const needed = showsLabels(plot) && ends.some((end) => end !== null && end < 0 === negative)
        if (!needed) return 0
        return horizontal ? widest(labels) + LABEL_GAP : LINE_HEIGHT
      }
      return [roomFor(true), roomFor(false)]
    },
  })
  const { plot, scale, value } = axes

  // Along x.
  const [xStart, xLength] = horizontal ? [plot.y, plot.height] : [plot.x, plot.width]
  const slot = slotIn(plot)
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
  const ticks = () => {
    if (horizontal) return numberTicks(along, names, xLength, () => LINE_HEIGHT - 8)
    if (resolved.kind !== 'number' || range === 0) {
      return xTicks({ x, resolved, formatX: labelX, along, slot, length: xLength, locale, measure })
    }
    return roundTicks({
      x: resolved.at,
      format: options.xFormat,
      place: (tick) => interpolate(resolved.at, along, tick),
      length: xLength,
      locale,
      measure,
    })
  }

  const marks = scale
    ? layoutReferences(
        { references, horizontal, format, formatX },
        {
          plot,
          width,
          measure,
          place(reference) {
            if (reference.x === undefined) return value(reference.value!)
            const position = resolved.locate(reference.x)
            return position === null ? null : interpolate(resolved.at, at, position)
          },
        },
      )
    : []

  let dataLabels: DataLabelMark[] = []
  let others: number[] = []
  if (scale && showsLabels(plot)) {
    const lines = marks.flatMap((mark) => (mark.upright === horizontal ? [mark.at] : []))
    dataLabels = ends.flatMap((number, index): DataLabelMark[] => {
      if (number === null) return []
      const label = labels[index]!
      const isRight = number < 0 !== horizontal
      const direction = isRight ? 1 : -1
      const start = pastLines(
        value(number) + direction * (isRight || horizontal ? END_GAP - 1 : END_GAP),
        horizontal ? measure(label) : DIGIT_HEIGHT,
        direction,
        lines,
      )
      const place = at[index]!
      return horizontal
        ? [{ x: start, y: place + 4, anchor: number < 0 ? 'end' : 'start', label }]
        : [{ x: place, y: start + (isRight ? DIGIT_HEIGHT : 0), anchor: 'middle', label }]
    })
  } else if (scale && direct) {
    const texts = [endNames(0), endNames(1)]
    const points = at.flatMap((x, index) =>
      series.flatMap(({ name, values }, order) => {
        const number = values[index] ?? null
        return number === null ? [] : [{ index, order, name, x, y: value(number) }]
      }),
    )
    const left = points.filter(({ index }) => index === 0)
    const right = points.filter(({ index }) => index === 1)
    const spreadLeft = spreadNames(
      [],
      left.map(({ y }) => y),
      plot,
    ).others
    others = right.map(({ y }) => y)
    const spreadRight = spreadNames(marks, others, plot).others
    dataLabels = [...left, ...right].map(({ index, order, name, x }, rank) => ({
      x: x + (index === 0 ? -LABEL_GAP : LABEL_GAP),
      y: [...spreadLeft, ...spreadRight][rank]! + 4,
      anchor: index === 0 ? 'end' : 'start',
      label: truncate(texts[index]![order]!, endWidth(index) + 1, measure),
      series: name,
    }))
  }

  return {
    ...axes,
    valueTicks: direct ? [] : axes.valueTicks,
    at,
    slot,
    xTicks: ticks().map((tick) => ({
      ...tick,
      at: tick.at + xStart,
      center: tick.center + xStart,
    })),
    references: breakLines(
      spreadNames(marks, others, plot).references,
      direct ? [] : dataLabels.map((label) => labelBox(label, measure)),
    ),
    dataLabels,
  }
}

function labelBox({ x, y, anchor, label }: DataLabelMark, measure: Measure): Rect {
  const width = measure(label)
  const start = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2
  return { x: start, y: y - DIGIT_HEIGHT, width, height: DIGIT_HEIGHT }
}
