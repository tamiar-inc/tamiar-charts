import { extent, max } from 'd3-array'
import type { ReactElement } from 'react'
import { layoutAxes } from '../core/axes.ts'
import { assignColors, type Paletted } from '../core/color.ts'
import { createFormatter, createXFormatter, type Formatter } from '../core/format.ts'
import { type Active, moveMark } from '../core/geometry.ts'
import { colors, type Mark, type Style, symbolPath } from '../core/marks.ts'
import { type Point, type PointsOptions, readPoints } from '../core/read-points.ts'
import { createValueScale } from '../core/scale.ts'
import { thinCloud } from '../core/thin.ts'
import { roundTicks, xTicks } from '../core/ticks.ts'
import { resolveX } from '../core/x.ts'
import type { ScatterSpec } from '../schema/specs.ts'
import { type ChartModel, type Kind, PlottedChart, type SelectExtras } from './plotted-chart.tsx'
import { drawUpright } from './upright.ts'

export type PointSelection = {
  series: string
  x: number
  y: number
  size?: number
  label?: string
}
export type PointExtras = SelectExtras<PointSelection>
export type ScatterChartProps = Omit<ScatterSpec, 'type'> & PointExtras

type PointsModel = ChartModel<PointSelection> & {
  options: PointsOptions
  /** The points from left to right. */
  series: (Paletted & { name: string; points: Point[] })[]
  largest: number | null
  format: Formatter
  formatX: (x: string | number) => string
}

/** Radius of the symbols, and of the largest point where the size says something. */
const SYMBOL = 4
const LARGEST = 18
/** A size close to 0 is still there. */
const SMALLEST = 2.5
/** How far from a point the pointer finds it. */
const REACH = 24
/** More points than this are smaller and let each other show through. */
const MANY = 400

export const scatter: Kind<PointsModel, PointSelection> = {
  type: 'scatter',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readPoints(spec, loading)
    const { xLabel = 'x', yLabel = 'y', sizeLabel = text.size, frame } = options
    const paletted = assignColors(
      options.series.map(({ name }) => name),
      options.colors,
    )
    const all = options.series.flatMap(({ points }) => points)
    const largest = max(all, ({ size }) => size) ?? null
    const series = options.series.map(({ name, points }, order) => ({
      name,
      ...paletted[order]!,
      // Sizes are only comparable on one shape.
      ...(largest !== null && { slot: 1 }),
      points: points.toSorted((a, b) => a.x - b.x),
    }))
    const format = createFormatter(options.format, locale)
    const sizes = createFormatter(options.sizeFormat, locale)
    const formatX = createXFormatter(
      all.map(({ x }) => x),
      options.xFormat,
      locale,
    )
    const sizeOf = ({ size }: Point) => (size === null ? '–' : sizes.full(size))
    const isHollow = largest !== null && all.some(({ size }) => size === null)
    const isLabeled = all.some(({ label }) => label)
    const model: PointsModel = {
      options,
      series,
      largest,
      format,
      formatX,
      frame,
      empty: all.length === 0,
      legend: series.map(({ name, color, slot }) => ({
        name,
        swatch: { kind: 'point', color, slot },
      })),
      showLegend: options.legend ?? series.length > (frame.title ? 1 : 0),
      notes: [
        ...(largest === null ? [] : [text.areaMeans(sizeLabel)]),
        ...(isHollow ? [text.hollowMeans(sizeLabel)] : []),
      ],
      summary: series
        .slice(0, 5)
        .map(({ name, points }) => {
          const count = createFormatter('number', locale).full(points.length)
          return `${name}: ${text.pointCount(count)}`
        })
        .join('. '),
      table: () => ({
        columns: [
          ...(isLabeled ? [''] : []),
          text.series,
          xLabel,
          yLabel,
          ...(largest === null ? [] : [sizeLabel]),
        ],
        rows: series.flatMap(({ name, points }) =>
          points.map((point) => [
            ...(isLabeled ? [point.label ?? ''] : []),
            name,
            formatX(point.x),
            format.full(point.y),
            ...(largest === null ? [] : [sizeOf(point)]),
          ]),
        ),
      }),
      describe({ index, series: order }) {
        const item = series[order]
        const point = item?.points[index]
        if (!point) return null
        const { color, slot, name } = item
        return {
          title: point.label ?? '',
          rows: [
            { swatch: { kind: 'point', color, slot }, name, value: '' },
            { name: xLabel, value: formatX(point.x) },
            { name: yLabel, value: format.full(point.y) },
            ...(largest === null
              ? []
              : [
                  {
                    name: sizeLabel,
                    value: point.size === null ? text.noData : sizeOf(point),
                  },
                ]),
          ],
        }
      },
      select({ index, series: order }) {
        const { name, points } = series[order]!
        const { x, y, size, label } = points[index]!
        return { series: name, x, y, ...(size !== null && { size }), ...(label && { label }) }
      },
    }
    return { model, issues }
  },

  layout({ options, series, largest, format, formatX }, { width, height }, measure, context) {
    const { references, xFormat } = options
    const names = { references, horizontal: false, format, formatX }
    const points = series.flatMap(({ points }) => points)
    const y = points.map((point) => point.y)
    const [low = 0, high = 0] = extent([...y, ...references.flatMap(({ value }) => value ?? [])])
    const edge = largest === null ? SYMBOL + 1 : LARGEST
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
          integers: options.format === 'number' && y.every(Number.isInteger),
        }),
      room: () => (largest === null ? [0, 0] : [edge, edge]),
    })
    const { plot } = axes

    const x = points.map((point) => point.x).sort((a, b) => a - b)
    const [first, last] = [x[0]!, x.at(-1)!]
    const inset = Math.min(edge, plot.width / 4)
    const along = (value: number) =>
      first === last
        ? plot.width / 2
        : inset + ((value - first) / (last - first)) * (plot.width - 2 * inset)
    const shared = { x, length: plot.width, locale: context.locale, measure }
    const ticks =
      first === last || xFormat === 'date'
        ? xTicks({
            ...shared,
            resolved: resolveX('line', x, xFormat),
            formatX,
            along: x.map(along),
            slot: plot.width,
          })
        : roundTicks({ ...shared, format: xFormat, place: along })

    const many = points.length > MANY
    const placed = series.map((item) => ({
      ...item,
      x: item.points.map((point) => plot.x + along(point.x)),
      y: item.points.map((point) => axes.value(point.y)),
      radius: item.points.map(({ size }) => {
        if (largest === null) return many ? SYMBOL * 0.7 : SYMBOL
        if (size === null) return SYMBOL
        return Math.max(SMALLEST, LARGEST * Math.sqrt(size / (largest || 1)))
      }),
    }))
    const marks = placed.flatMap((item): Mark[] => {
      const draw = (indexes: number[], style: Style): Mark => ({
        kind: 'points',
        path: symbolPath(item.slot),
        x: indexes.map((index) => item.x[index]!),
        y: indexes.map((index) => item.y[index]!),
        scale: indexes.map((index) => item.radius[index]! / SYMBOL),
        series: item.name,
        ...style,
      })
      const all = item.radius.map((_, index) => index)
      const edge = { stroke: colors.background, lineWidth: 1 }
      if (largest === null) {
        const look = { fill: item.color, ...(many ? { opacity: 0.6 } : edge) }
        return [draw(many ? thinCloud(item.x, item.y) : all, look)]
      }
      const isSized = (index: number) => item.points[index]!.size !== null
      return [
        // Small points lie on top of large ones.
        draw(
          all.filter(isSized).sort((a, b) => item.radius[b]! - item.radius[a]!),
          { fill: item.color, opacity: 0.6 },
        ),
        draw(
          all.filter((index) => !isSized(index)),
          { fill: colors.background, stroke: item.color, lineWidth: 1.5 },
        ),
      ]
    })

    const at = ({ series, index }: Active) => {
      const { x, y } = placed[series]!
      return { x: x[index]!, y: y[index]! }
    }
    return {
      ...drawUpright({
        axes,
        marks,
        ticks,
        names,
        measure,
        text: context.text,
        placeX: (value) => (typeof value === 'number' ? plot.x + along(value) : null),
      }),
      find(left, top) {
        let found: Active | null = null
        let nearest = REACH
        placed.forEach(({ x, y, radius }, order) => {
          x.forEach((place, index) => {
            const distance = Math.hypot(place - left, y[index]! - top) - radius[index]!
            if (distance >= nearest) return
            nearest = distance
            found = { index, series: order }
          })
        })
        return found
      },
      move: (active, key) =>
        moveMark(
          series.map(({ points }) => points.length),
          active,
          key,
        ),
      anchor: at,
      highlight(active) {
        const { x, y } = at(active)
        const { radius, color } = placed[active.series]!
        return (
          <circle
            className="tc-dot"
            cx={x}
            cy={y}
            r={Math.max(5, radius[active.index]! + 1)}
            fill={color}
          />
        )
      },
    }
  },
}

export const ScatterChart = (props: ScatterChartProps): ReactElement => (
  <PlottedChart kind={scatter} props={props} />
)
