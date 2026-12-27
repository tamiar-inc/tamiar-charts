import { extent } from 'd3-array'
import { describeMark, type TableData, tabulate } from '../core/describe.ts'
import { createFormatter, formatChange } from '../core/format.ts'
import { type Active, findMark, moveMark } from '../core/geometry.ts'
import { type HostProps, specOf } from '../core/host-props.ts'
import type { SeriesLayout } from '../core/layout.ts'
import { type NumberOptions, type Props, readNumber, type SeriesOptions } from '../core/read.ts'
import { createSeriesModel, hasValues, type SeriesModel } from '../core/series.ts'
import type { ChartText } from '../core/text.ts'
import { resolveX } from '../core/x.ts'
import type { KpiSpec } from '../schema/specs.ts'
import type { ChartComponent, Config, Host } from '../view/chart.ts'
import { plotFallback } from '../view/data-table.ts'
import { type Child, type Element, h } from '../view/element.ts'
import { createFrame } from '../view/frame.ts'
import { createUnchanged, memo } from '../view/memo.ts'
import { createPlot } from '../view/plot.ts'
import { createSize, KEEPS_SIZE, type Size } from '../view/size.ts'
import { changeText } from '../view/texts.ts'
import { lineMarks } from './line-marks.ts'

export type KpiChartProps = Omit<KpiSpec, 'type'> & HostProps

/** The trend is a line chart with one series. */
const trendOptions = (options: NumberOptions): SeriesOptions => {
  const { frame, trend, xFormat, format } = options
  const x = options.x.length > 0 ? options.x : trend.map((_, index) => index)
  return {
    type: 'line',
    frame,
    x,
    resolved: resolveX('line', x, xFormat),
    series: [{ name: frame.title ?? '', values: trend }],
    format,
    xFormat,
    colors: {},
    references: [],
    incomplete: 0,
    stacked: false,
    cumulative: false,
    horizontal: false,
  }
}

/** Fills the box from the lowest to the highest value; both are written under it. */
function layoutTrend(model: SeriesModel, { width, height }: Size): SeriesLayout {
  const inset = 6
  const [first = 0, last = 0] = extent(model.resolved.at)
  const [low = 0, high = 0] = extent(model.series[0]!.values.filter((value) => value !== null))
  const share = (value: number, from: number, to: number) =>
    from === to ? 0.5 : (value - from) / (to - from)
  const plot = { x: inset, y: inset, width: width - 2 * inset, height: height - 2 * inset }
  return {
    width,
    height,
    plot,
    horizontal: false,
    at: model.resolved.at.map((at) => plot.x + share(at, first, last) * plot.width),
    slot: 0,
    scale: null,
    tear: null,
    value: (value) => plot.y + (1 - share(value, low, high)) * plot.height,
    valueTicks: [],
    xTicks: [],
    topLabel: '',
    bottomLabel: '',
    shortened: [],
    references: [],
    dataLabels: [],
  }
}

export const KpiChart: ChartComponent<KpiChartProps> = {
  type: 'kpi',
  create(host) {
    const frame = createFrame(host)
    const trend = createTrend(host)
    const unchanged = createUnchanged<Props>()
    const read = memo((spec: Props, locale: string, text: ChartText, loading: boolean) => {
      const { options, issues } = readNumber(spec, loading)
      const model = createSeriesModel(trendOptions(options), locale, text, loading)
      const hasTrend = hasValues(model)
      const table = hasTrend && options.x.length > 0 ? () => tabulate(model, text) : null
      return { options, issues, model, hasTrend, table }
    })
    return {
      render(props, config) {
        const { locale, text } = config
        const loading = props.loading === true
        const spec = unchanged(specOf(props))
        const { options, issues, model, hasTrend, table } = read(spec, locale, text, loading)
        const label = options.frame.title ?? text.types.kpi
        return frame({
          options: options.frame,
          type: text.types.kpi,
          text,
          loading,
          problem: issues.length > 0 ? { message: text.error, fixes: issues } : null,
          empty: options.value === undefined && !hasTrend,
          placeholder: h('div', { class: 'tc-number-placeholder' }),
          table,
          notes: model.notes,
          className: props.className,
          content: [
            figures(options, loading, config),
            hasTrend && [
              trend.render(model, table, label, config),
              h('p', { class: 'tc-note' }, rangeOf(model, text)),
            ],
          ],
        })
      },
      measure: trend.measure,
      settle: trend.settle,
      destroy: trend.destroy,
    }
  },
}

/** The value, and its change. */
function figures(
  { value, previous, format, compareLabel }: NumberOptions,
  loading: boolean,
  { locale, text }: Config,
): Element {
  const { full } = createFormatter(format, locale)
  const shown = value == null ? null : full(value)
  const className = shown === null ? 'tc-muted' : shown.length > 12 ? 'tc-long' : ''
  const missing = value === undefined && loading ? text.loading : text.noData
  const change = (previous: number) =>
    h(
      'span',
      { class: 'tc-change' },
      value != null &&
        changeText({
          value,
          previous,
          text: formatChange(value, previous, format, locale, text.points),
        }),
      h(
        'span',
        { key: 'previous', class: 'tc-muted' },
        compareLabel ?? text.previous,
        ' ',
        full(previous),
      ),
    )
  return h(
    'div',
    { key: 'number', class: 'tc-number' },
    h('strong', { class: className }, shown ?? missing),
    previous !== null && change(previous),
  )
}

function rangeOf({ series, format }: SeriesModel, text: ChartText): string {
  const [low = 0, high = 0] = extent(series[0]!.values.filter((value) => value !== null))
  return `${text.low} ${format.full(low)} · ${text.high} ${format.full(high)}`
}

function createTrend(host: Host) {
  const plot = createPlot(host)
  const size = createSize(host.refresh)
  const draw = memo((model: SeriesModel, size: Size) => {
    const layout = layoutTrend(model, size)
    return { layout, marks: lineMarks(model, layout) }
  })

  const surface = (
    model: SeriesModel,
    size: Size,
    hasX: boolean,
    { locale, text }: Config,
  ): Element => {
    const { layout, marks } = draw(model, size)
    const { values, color } = model.series[0]!
    const y = ({ index }: Active) => {
      const value = values[index] ?? null
      return value === null ? null : layout.value(value)
    }
    return plot.render({
      width: layout.width,
      height: layout.height,
      marks,
      emphasis: null,
      label: rangeOf(model, text),
      text,
      find: (x, at) => findMark(model, layout, x, at),
      move: (active, key) => moveMark([model.x.length], active, key),
      describe(active) {
        if (active.index >= model.x.length) return null
        const content = describeMark(model, active, locale, text)
        return hasX ? content : { ...content, title: '' }
      },
      anchor: (active) => ({ x: layout.at[active.index]!, y: y(active) ?? 0 }),
      highlight(active) {
        const cy = y(active)
        if (cy === null) return []
        const cx = layout.at[active.index]!
        return [{ kind: 'circle', class: 'tc-dot', cx, cy, r: 4, fill: color }]
      },
    })
  }

  return {
    render(
      model: SeriesModel,
      /** Null when the values have no x. */
      table: (() => TableData) | null,
      label: string,
      config: Config,
    ): Element {
      const space = size.current()
      let content: Child
      if (space) content = surface(model, space, table !== null, config)
      else if (table) content = plotFallback(label, table, host.isLive())
      return h(
        'div',
        { key: 'trend', class: 'tc-trend', style: KEEPS_SIZE, ref: size.ref },
        content,
      )
    },
    measure: size.measure,
    settle() {
      size.settle()
      plot.settle()
    },
    destroy() {
      size.destroy()
      plot.destroy()
    },
  }
}
