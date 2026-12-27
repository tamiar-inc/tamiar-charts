import { extent } from 'd3-array'
import type { ReactElement } from 'react'
import { layoutAxes } from '../core/axes.ts'
import { createFormatter, createXFormatter, type Formatter } from '../core/format.ts'
import { moveMark } from '../core/geometry.ts'
import { interpolate, placeSlots } from '../core/layout.ts'
import { colors, type Mark, symbolPath } from '../core/marks.ts'
import { listValues } from '../core/parts.ts'
import { type Box, type BoxOptions, readBoxes } from '../core/read-distribution.ts'
import { createValueScale } from '../core/scale.ts'
import { xTicks } from '../core/ticks.ts'
import type { BoxSpec } from '../schema/specs.ts'
import { type ChartModel, type Kind, PlottedChart, type SelectExtras } from './plotted-chart.tsx'
import { drawUpright } from './upright.ts'

export type BoxSelection = { label: string }
export type BoxExtras = SelectExtras<BoxSelection>
export type BoxChartProps = Omit<BoxSpec, 'type'> & BoxExtras

type BoxModel = ChartModel<BoxSelection> & {
  options: BoxOptions
  format: Formatter
  formatX: (x: string | number) => string
}

const COLOR = 'var(--tc-c1)'
const MAX_BOX = 48
const OUTLIER = 2.5
const fromTop = ['max', 'q3', 'median', 'q1', 'min'] as const

export const box: Kind<BoxModel, BoxSelection> = {
  type: 'box',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readBoxes(spec, loading)
    const { boxes, incomplete } = options
    const format = createFormatter(options.format, locale)
    const count = createFormatter('number', locale)
    const formatX = createXFormatter(
      boxes.map(({ label }) => label),
      undefined,
      locale,
    )
    const isIncomplete = (index: number) => index >= boxes.length - incomplete
    const optional = (value: number | null, print = format) =>
      value === null ? '–' : print.full(value)
    const model: BoxModel = {
      options,
      format,
      formatX,
      frame: options.frame,
      empty: boxes.length === 0,
      legend: [
        {
          name: text.incomplete,
          swatch: { kind: 'incomplete', color: 'currentColor', slot: 1 },
          passive: true,
        },
      ],
      showLegend: incomplete > 0,
      notes: [],
      summary: listValues(
        boxes.map(({ label, median }) => ({
          label: formatX(label),
          value: `${text.quantiles.median} ${format.full(median)}`,
        })),
        text,
      ),
      table: () => ({
        columns: [
          options.xLabel ?? '',
          ...fromTop.toReversed().map((key) => text.quantiles[key]),
          text.mean,
          text.count,
          text.outliers,
        ],
        rows: boxes.map((item, index) => [
          formatX(item.label) + (isIncomplete(index) ? ` (${text.incomplete})` : ''),
          ...fromTop.toReversed().map((key) => format.full(item[key])),
          optional(item.mean),
          optional(item.count, count),
          item.outliers.map(format.full).join('; ') || '–',
        ]),
      }),
      describe({ index }) {
        const item = boxes[index]
        if (!item) return null
        const { mean, count: size, outliers } = item
        return {
          title: formatX(item.label),
          ...(isIncomplete(index) && { note: text.incomplete }),
          rows: [
            ...fromTop.map((key) => ({ name: text.quantiles[key], value: format.full(item[key]) })),
            ...(mean === null ? [] : [{ name: text.mean, value: format.full(mean) }]),
            ...(size === null ? [] : [{ name: text.count, value: count.full(size) }]),
            ...(outliers.length > 0
              ? [{ name: text.outliers, value: count.full(outliers.length) }]
              : []),
          ],
        }
      },
      select: ({ index }) => ({ label: boxes[index]!.label }),
    }
    return { model, issues }
  },

  layout({ options, format, formatX }, { width, height }, measure, { locale, text }) {
    const { boxes, resolved, references, incomplete } = options
    const names = { references, horizontal: false, format, formatX }
    const values = [
      ...boxes.flatMap(({ min, max, mean, outliers }) => [min, max, mean ?? min, ...outliers]),
      ...references.flatMap(({ value }) => value ?? []),
    ]
    const [low = 0, high = 0] = extent(values)
    const axes = layoutAxes({
      width,
      height,
      measure,
      xLabel: options.xLabel,
      yLabel: options.yLabel,
      names,
      scaleFor: (count) =>
        createValueScale(low, high, {
          count,
          format: options.format,
          fromZero: false,
          integers: options.format === 'number' && values.every(Number.isInteger),
        }),
    })
    const { plot, value } = axes
    const { slot, along } = placeSlots(resolved, plot.width)
    const at = along.map((place) => place + plot.x)
    const size = Math.max(1, Math.min(MAX_BOX, slot * 0.6))
    const marks = boxes.flatMap((item, index) =>
      boxMarks(item, at[index]!, size, value, index >= boxes.length - incomplete),
    )
    return {
      ...drawUpright({
        axes,
        marks,
        ticks: xTicks({
          x: boxes.map(({ label }) => label),
          resolved,
          formatX,
          along,
          slot,
          length: plot.width,
          locale,
          measure,
        }),
        names,
        measure,
        text,
        placeX(x) {
          const position = resolved.locate(x)
          return position === null ? null : interpolate(resolved.at, at, position)
        },
      }),
      find(x) {
        const distances = at.map((place) => Math.abs(place - x))
        return { index: distances.indexOf(Math.min(...distances)), series: 0 }
      },
      move: (active, key) => moveMark([boxes.length], active, key),
      anchor: ({ index }) => ({ x: at[index]! + size / 2, y: value(boxes[index]!.median) }),
      highlight: ({ index }) => [
        {
          kind: 'rect',
          class: 'tc-band',
          x: at[index]! - slot / 2,
          y: plot.y,
          width: slot,
          height: plot.height,
        },
      ],
    }
  },
}

function boxMarks(
  { min, q1, median, q3, max, mean, outliers }: Box,
  middle: number,
  size: number,
  value: (value: number) => number,
  isIncomplete: boolean,
): Mark[] {
  const across = (at: number, width: number, thick: number, fill: string): Mark => ({
    kind: 'box',
    x: middle - width / 2,
    y: value(at) - thick / 2,
    width,
    height: thick,
    sharp: true,
    fill,
  })
  const whisker = (from: number, to: number): Mark => ({
    kind: 'box',
    x: middle - 0.5,
    y: value(to),
    width: 1,
    height: value(from) - value(to),
    sharp: true,
    fill: COLOR,
  })
  const shape = {
    kind: 'box' as const,
    x: middle - size / 2,
    y: value(q3),
    width: size,
    height: value(q1) - value(q3),
  }
  return [
    ...(q1 > min ? [whisker(min, q1)] : []),
    ...(max > q3 ? [whisker(q3, max)] : []),
    across(min, size / 2, 1, COLOR),
    across(max, size / 2, 1, COLOR),
    { ...shape, fill: COLOR, opacity: 0.25 },
    { ...shape, stroke: COLOR, ...(isIncomplete && { dash: [3, 3] }) },
    across(median, size, 2, colors.text),
    ...(mean === null
      ? []
      : [
          {
            kind: 'path' as const,
            path: symbolPath(1),
            x: middle,
            y: value(mean),
            scale: 0.75,
            fill: colors.background,
            stroke: colors.text,
          },
        ]),
    {
      kind: 'points',
      path: symbolPath(1),
      x: outliers.map(() => middle),
      y: outliers.map(value),
      scale: outliers.map(() => OUTLIER / 4),
      stroke: COLOR,
    },
  ]
}

export const BoxChart = (props: BoxChartProps): ReactElement => (
  <PlottedChart kind={box} props={props} />
)
