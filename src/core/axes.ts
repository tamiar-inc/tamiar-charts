import type { Rect } from './layout.ts'
import { type Measure, truncate } from './measure.ts'
import {
  LABEL_GAP,
  LINE_HEIGHT,
  type ReferenceMark,
  type ReferenceNames,
  referenceRoom,
} from './references.ts'
import type { ValueScale } from './scale.ts'
import type { ChartText } from './text.ts'
import { numberTicks, type Tick } from './ticks.ts'

export type AxesLayout = {
  width: number
  height: number
  plot: Rect
  /** Values go to the right instead of up. */
  horizontal: boolean
  scale: ValueScale | null
  /** The end of a truncated axis that is closer to zero. */
  tear: { at: number; label: string; below: boolean } | null
  /** Pixel of a value along the value axis. */
  value: (value: number) => number
  valueTicks: Tick[]
  /** Names of the axes: over the axis at the side, and under the one at the bottom. */
  topLabel: string
  bottomLabel: string
  /** Names of axes that had to be shortened. */
  shortened: string[]
}

type AxesRequest = {
  width: number
  height: number
  measure: Measure
  horizontal?: boolean
  xLabel: string | undefined
  yLabel: string | undefined
  /** Reference lines, whose names need room. */
  names: ReferenceNames
  scaleFor: (count: number) => ValueScale | null
  /** Width of the texts beside the plot, if they are not the values. */
  left?: number
  right?: number
  /** Space in the plot before the lowest and after the highest value. */
  room?: (plot: Rect) => [low: number, high: number]
}

const PAD = 10

/** The plot, and the values along it. */
export function layoutAxes({
  width,
  height,
  measure,
  horizontal = false,
  xLabel,
  yLabel,
  names,
  scaleFor,
  left,
  right = 0,
  room = () => [0, 0],
}: AxesRequest): AxesLayout {
  const [topLabel = '', bottomLabel = ''] = horizontal ? [xLabel, yLabel] : [yLabel, xLabel]
  const beside = referenceRoom(names, width, measure)
  const top = PAD + (topLabel ? LINE_HEIGHT + 4 : 0) + beside.top
  const bottom = height - 24 - (bottomLabel ? LINE_HEIGHT : 0)

  const [space, spacing] = horizontal ? [width, 90] : [bottom - top, 44]
  const tickCount = Math.floor(space / spacing)
  const scale = scaleFor(Math.min(8, Math.max(space < spacing ? 1 : 2, tickCount)))
  const labels = scale
    ? scale.ticks.map(names.format.ticks(scale.step, Math.max(...scale.domain.map(Math.abs))))
    : []

  const start = LABEL_GAP + (left ?? (scale ? Math.max(...labels.map(measure)) : 32))
  const end = Math.max(PAD, right && right + LABEL_GAP, beside.right)
  const plot: Rect = {
    x: start,
    y: top,
    width: Math.max(1, width - start - end),
    height: Math.max(1, bottom - top),
  }

  const [low, high] = scale?.domain ?? [0, 1]
  const [lowRoom, highRoom] = room(plot)
  const inner = Math.max(1, (horizontal ? plot.width : plot.height) - lowRoom - highRoom)
  const value = (number: number): number => {
    const share = lowRoom + ((number - low) / (high - low)) * inner
    return horizontal ? plot.x + share : plot.y + plot.height - share
  }
  const ticks = (scale?.ticks ?? []).map((tick, index) => ({
    at: value(tick),
    center: value(tick),
    label: labels[index]!,
  }))
  const valueTicks = horizontal
    ? numberTicks(
        ticks.map(({ at }) => at - plot.x),
        labels,
        plot.width,
        measure,
      ).map((tick) => ({ ...tick, at: tick.at + plot.x, center: tick.center + plot.x }))
    : // A very low plot has no room for every label.
      ticks.filter((_, index) => index % Math.ceil((14 * ticks.length) / plot.height) === 0)

  const shown = [topLabel, bottomLabel].map((name) => truncate(name, width, measure))
  return {
    width,
    height,
    plot,
    horizontal,
    scale,
    tear: scale?.truncated
      ? low > 0
        ? { at: value(low), label: labels[0]!, below: true }
        : { at: value(high), label: labels.at(-1)!, below: false }
      : null,
    value,
    valueTicks,
    topLabel: shown[0]!,
    bottomLabel: shown[1]!,
    shortened: [xLabel ?? '', yLabel ?? ''].filter((name) => name && !shown.includes(name)),
  }
}

/** What the axes cannot say at this size. */
export const axesNotes = (
  { tear, shortened }: AxesLayout,
  references: ReferenceMark[],
  text: ChartText,
): string[] => [
  ...(tear ? [(tear.below ? text.axisStart : text.axisEnd)(tear.label)] : []),
  ...references.flatMap((reference) => (reference.text ? [] : [`${reference.note}.`])),
  ...shortened.map((name) => `${name}.`),
]
