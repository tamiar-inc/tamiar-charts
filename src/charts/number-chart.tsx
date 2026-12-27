import { extent } from 'd3-array'
import { type ReactElement, useMemo } from 'react'
import { describeMark, type TableData, tabulate } from '../core/describe.ts'
import { createFormatter, formatChange } from '../core/format.ts'
import { type Active, findMark, moveMark } from '../core/geometry.ts'
import type { SeriesLayout } from '../core/layout.ts'
import { type NumberOptions, readNumber, type SeriesOptions } from '../core/read.ts'
import { createSeriesModel, hasValues, type SeriesModel } from '../core/series.ts'
import type { ChartText } from '../core/text.ts'
import { resolveX } from '../core/x.ts'
import { type ChartExtras, Frame } from '../parts/frame.tsx'
import { Guard } from '../parts/guard.tsx'
import { Plot } from '../parts/plot.tsx'
import { PlotFallback } from '../parts/plot-fallback.tsx'
import { useChartConfig } from '../parts/provider.tsx'
import { type Size, useSize } from '../parts/use-size.ts'
import { useSpec } from '../parts/use-spec.ts'
import type { NumberSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'

export type NumberChartProps = Omit<NumberSpec, 'type'> & ChartExtras

export function NumberChart(props: NumberChartProps): ReactElement {
  const config = useChartConfig(props.locale)
  return (
    <Guard type="number" props={props} text={config.text}>
      <NumberBody props={props} {...config} />
    </Guard>
  )
}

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

function NumberBody({
  props,
  locale,
  text,
}: {
  props: ChartExtras
  locale: string
  text: ChartText
}): ReactElement {
  const loading = props.loading === true
  const spec = useSpec(props)
  const { options, issues, model } = useMemo(() => {
    const { options, issues } = readNumber(spec, loading)
    return {
      options,
      issues,
      model: createSeriesModel(trendOptions(options), locale, text, loading),
    }
  }, [spec, locale, text, loading])
  const { value, previous, format } = options
  const { full } = createFormatter(format, locale)
  const shown = value == null ? null : full(value)
  const hasTrend = hasValues(model)
  const table = hasTrend && options.x.length > 0 ? () => tabulate(model, text) : null
  return (
    <Frame
      options={options.frame}
      type={text.types.number}
      text={text}
      loading={loading}
      problem={issues.length > 0 ? { message: text.error, fixes: issues } : null}
      empty={value === undefined && !hasTrend}
      placeholder={<div className="tc-number-placeholder" />}
      table={table}
      notes={model.notes}
      actions={props.actions}
      className={props.className}
    >
      <div className="tc-number">
        <strong className={shown === null ? 'tc-muted' : shown.length > 12 ? 'tc-long' : ''}>
          {shown ?? (value === undefined && loading ? text.loading : text.noData)}
        </strong>
        {previous !== null && (
          <span className="tc-change">
            {value != null && (
              <Change
                value={value}
                previous={previous}
                text={formatChange(value, previous, format, locale, text.points)}
              />
            )}
            <span className="tc-muted">
              {options.compareLabel ?? text.previous} {full(previous)}
            </span>
          </span>
        )}
      </div>
      {hasTrend && (
        <Trend
          model={model}
          table={table}
          label={options.frame.title ?? text.types.number}
          locale={locale}
          text={text}
        />
      )}
    </Frame>
  )
}

function Change({
  value,
  previous,
  text,
}: {
  value: number
  previous: number
  text: string
}): ReactElement {
  const arrow =
    value > previous ? 'M0 6L4 0L8 6Z' : value < previous ? 'M0 0L4 6L8 0Z' : 'M0 2H8V4H0Z'
  return (
    <span className="tc-delta">
      <svg width="8" height="6" aria-hidden="true">
        <path d={arrow} />
      </svg>
      {text}
    </span>
  )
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

function Trend({
  model,
  table,
  label,
  locale,
  text,
}: {
  model: SeriesModel
  /** Null when the values have no x. */
  table: (() => TableData) | null
  label: string
  locale: string
  text: ChartText
}): ReactElement {
  const [ref, size] = useSize()
  const layout = useMemo(() => size && layoutTrend(model, size), [model, size])
  const marks = useMemo(() => (layout ? lineMarks(model, layout) : []), [model, layout])
  const [low = 0, high = 0] = extent(model.series[0]!.values.filter((value) => value !== null))
  const range = `${text.low} ${model.format.full(low)} · ${text.high} ${model.format.full(high)}`
  const y = (active: Active) => {
    const value = model.series[0]!.values[active.index] ?? null
    return value === null || !layout ? null : layout.value(value)
  }
  return (
    <>
      <div className="tc-trend" ref={ref}>
        {!layout && table && <PlotFallback label={label} table={table} />}
        {layout && (
          <Plot
            width={layout.width}
            height={layout.height}
            marks={marks}
            label={range}
            text={text}
            find={(x, at) => findMark(model, layout, x, at)}
            move={(active, key) => moveMark([model.x.length], active, key)}
            describe={(active) => {
              if (active.index >= model.x.length) return null
              const content = describeMark(model, active, locale, text)
              return table ? content : { ...content, title: '' }
            }}
            anchor={(active) => ({ x: layout.at[active.index]!, y: y(active) ?? 0 })}
            highlight={(active) => {
              const at = y(active)
              return (
                at !== null && (
                  <circle
                    className="tc-dot"
                    cx={layout.at[active.index]}
                    cy={at}
                    r="4"
                    fill={model.series[0]!.color}
                  />
                )
              )
            }}
          />
        )}
      </div>
      <p className="tc-note">{range}</p>
    </>
  )
}
