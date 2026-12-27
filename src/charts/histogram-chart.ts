import { max, min, sum } from 'd3-array'
import { layoutAxes } from '../core/axes.ts'
import { createFormatter, createXFormatter, type Formatter, formatShare } from '../core/format.ts'
import { moveMark } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import type { Mark } from '../core/marks.ts'
import { listValues } from '../core/parts.ts'
import { type Bin, type BinsOptions, readBins } from '../core/read-distribution.ts'
import { inRange } from '../core/read-points.ts'
import { createValueScale } from '../core/scale.ts'
import { numberTicks, roundTicks } from '../core/ticks.ts'
import type { HistogramSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { type ChartModel, type Kind, plotted, type SelectExtras } from './plotted-chart.ts'
import { drawUpright } from './upright.ts'

export type BinExtras = SelectExtras<Bin>
export type HistogramChartProps = Omit<HistogramSpec, 'type'> & BinExtras

type BinsModel = ChartModel<Bin> & {
  options: BinsOptions
  /** Height of each bar, so that its area is true to its count. */
  heights: number[]
  isEven: boolean
  format: Formatter
  formatX: (x: string | number) => string
}

const COLOR = 'var(--tc-c1)'

export const histogram: Kind<BinsModel, Bin> = {
  type: 'histogram',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readBins(spec, loading)
    const { bins } = options
    const format = createFormatter(options.format, locale)
    const formatX = createXFormatter(
      bins.flatMap(({ from, to }) => [from, to]),
      options.xFormat,
      locale,
    )
    const widths = bins.map(({ from, to }) => to - from)
    const [narrow = 1, wide = 1] = [min(widths), max(widths)]
    // Not what edges like 0.1 are off by.
    const isEven = wide - narrow <= wide * 1e-6
    const all = sum(bins, ({ count }) => count)
    // Of a sum that still grows, no share is known yet.
    const share = (count: number) => (all > 0 && !loading ? formatShare(count, all, locale) : '–')
    const range = ({ from, to }: Bin) => `${formatX(from)} – ${formatX(to)}`
    // The width of a date is a time, in milliseconds.
    const widthOf = (width: number) =>
      options.xFormat === 'date'
        ? createFormatter('duration', locale).full(width / 1000)
        : createFormatter(options.xFormat ?? 'number', locale).full(width)
    const model: BinsModel = {
      options,
      heights: bins.map(({ count }, index) => (isEven ? count : (count * narrow) / widths[index]!)),
      isEven,
      format,
      formatX,
      frame: options.frame,
      empty: bins.length === 0,
      legend: [],
      showLegend: false,
      notes: isEven ? [] : [text.countPer(widthOf(narrow))],
      summary: listValues(
        bins
          .toSorted((a, b) => b.count - a.count)
          .map((bin) => ({ label: range(bin), value: format.full(bin.count) })),
        text,
      ),
      table: () => ({
        columns: [options.xLabel ?? '', options.yLabel ?? text.count, text.share],
        rows: bins.map((bin) => [range(bin), format.full(bin.count), share(bin.count)]),
      }),
      describe({ index }) {
        const bin = bins[index]
        if (!bin) return null
        return {
          title: range(bin),
          rows: [
            { name: options.yLabel ?? text.count, value: format.full(bin.count) },
            { name: text.share, value: share(bin.count) },
          ],
        }
      },
      select: ({ index }) => bins[index]!,
    }
    return { model, issues }
  },

  layout(
    { options, heights, isEven, format, formatX },
    { width, height },
    measure,
    { locale, text },
  ) {
    const { bins, references } = options
    const names = { references, horizontal: false, format, formatX }
    const highest = max([...heights, ...references.flatMap(({ value }) => value ?? [])]) ?? 0
    const axes = layoutAxes({
      width,
      height,
      measure,
      xLabel: options.xLabel,
      yLabel: options.yLabel,
      names,
      scaleFor: (count) =>
        createValueScale(0, highest, {
          count,
          format: options.format,
          fromZero: true,
          integers: options.format === 'number' && heights.every(Number.isInteger),
        }),
    })
    const { plot, value } = axes
    const [first, last] = [bins[0]!.from, bins.at(-1)!.to]
    const along = (x: number) => ((x - first) / (last - first)) * plot.width
    const { locate } = inRange([first, last])
    const boxes = bins.map(({ from, to }, index): Rect => {
      const top = value(heights[index]!)
      return {
        x: plot.x + along(from),
        y: top,
        width: along(to) - along(from),
        height: value(0) - top,
      }
    })
    const marks = boxes.map((box): Mark => {
      // A hairline between neighbors, where there is something to spare.
      const gap = box.width >= 4 ? 1 : 0
      return { kind: 'box', ...box, x: box.x + gap / 2, width: box.width - gap, fill: COLOR }
    })
    const edges = [...new Set(bins.flatMap(({ from, to }) => [from, to]))]
    const { xFormat = 'number' } = options
    const isDate = xFormat === 'date'
    const numbers = createFormatter(isDate ? 'number' : xFormat, locale)
    const ends = numberTicks(
      edges.map(along),
      edges.map(isDate ? formatX : numbers.short),
      plot.width,
      measure,
    )
    const ticks =
      ends.length === edges.length || isDate || !isEven
        ? ends
        : roundTicks({
            x: [first, last],
            format: xFormat,
            place: along,
            length: plot.width,
            locale,
            measure,
          })
    return {
      ...drawUpright({
        axes,
        marks,
        ticks,
        names,
        measure,
        text,
        placeX: (x) => (locate(x) === null ? null : plot.x + along(Number(x))),
      }),
      find(x) {
        const index = boxes.findIndex((box) => x < box.x + box.width)
        return { index: index < 0 ? boxes.length - 1 : index, series: 0 }
      },
      move: (active, key) => moveMark([bins.length], active, key),
      anchor: ({ index }) => {
        const { x, y, width } = boxes[index]!
        return { x: x + width, y }
      },
      highlight: ({ index }) => {
        const { x, width } = boxes[index]!
        return [{ kind: 'rect', class: 'tc-band', x, y: plot.y, width, height: plot.height }]
      },
    }
  },
}

export const HistogramChart: ChartComponent<HistogramChartProps> =
  /* @__PURE__ */ plotted(histogram)
