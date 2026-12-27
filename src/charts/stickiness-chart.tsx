import { sum } from 'd3-array'
import type { ReactElement } from 'react'
import { describeMark } from '../core/describe.ts'
import { formatPeriods, formatShare } from '../core/format.ts'
import { readStickiness } from '../core/read-presets.ts'
import type { StickinessSpec } from '../schema/specs.ts'
import { barMarks } from './bar-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { presetKind, type SeriesExtras } from './series-kind.tsx'

export type StickinessChartProps = Omit<StickinessSpec, 'type'> & SeriesExtras

/** Bars over the number of active periods. */
const stickiness = /* @__PURE__ */ presetKind({
  type: 'stickiness',
  marksOf: barMarks,
  read(spec, { loading, text }) {
    const { options, issues } = readStickiness(spec, loading)
    const xLabel = options.xLabel ?? text.activePeriods[options.interval]
    return { options: { ...options, xLabel }, issues }
  },
  adapt: (data, { interval }, { locale }) => ({
    ...data,
    labelX: String,
    formatX: (count) => formatPeriods(Number(count), interval, locale),
  }),
  describe(data, active, { locale, text, loading }) {
    const content = describeMark(data, active, locale, text)
    const { values } = data.series[active.series]!
    const value = values[active.index] ?? null
    if (value === null || loading) return content
    // Everybody has one number of active periods, so the values add up to all people.
    const share = { name: text.share, value: formatShare(value, sum(values), locale) }
    return { ...content, rows: [...content.rows, share] }
  },
})

export const StickinessChart = (props: StickinessChartProps): ReactElement => (
  <PlottedChart kind={stickiness} props={props} />
)
