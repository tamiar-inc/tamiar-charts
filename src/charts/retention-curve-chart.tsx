import type { ReactElement } from 'react'
import { describeMark } from '../core/describe.ts'
import type { SeriesOptions } from '../core/read.ts'
import { readRetention, type RetentionOptions } from '../core/read-retention.ts'
import { resolveX } from '../core/x.ts'
import type { RetentionCurveSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { describeCohorts, selectPeople } from './retention.ts'
import { presetKind, type SeriesExtras } from './series-kind.tsx'

export type RetentionCurveChartProps = Omit<RetentionCurveSpec, 'type'> & SeriesExtras

/** A line per cohort, over the periods after its start. */
export const retentionCurve = /* @__PURE__ */ presetKind<
  SeriesOptions & { retention: RetentionOptions }
>({
  type: 'retention-curve',
  marksOf: lineMarks,
  read(spec, context) {
    const { options, issues } = readRetention(spec, context.loading)
    const { x, cohorts, interval, xLabel = context.text.periodsAfter[interval] } = options
    const { nameOf } = describeCohorts(options, context)
    const series = cohorts.map(({ name, size, values, incomplete = 0 }) => ({
      name,
      label: nameOf(name),
      incomplete,
      values: x.map((_, index) => {
        const value = values[index] ?? null
        return value === null || !size ? null : value / size
      }),
    }))
    return {
      options: {
        ...options,
        type: 'line',
        format: 'percent',
        resolved: resolveX('line', x),
        xLabel,
        series,
        incomplete: 0,
        stacked: false,
        cumulative: false,
        horizontal: false,
        retention: options,
      },
      issues,
    }
  },
  adapt: (data, { retention }, context) => {
    const { period } = describeCohorts(retention, context)
    return { ...data, formatX: (x) => period(retention.x.indexOf(Number(x))) }
  },
  select: ({ index, series }, { retention }) => selectPeople(retention, index, series),
  describe(data, active, context, { retention }) {
    const { locale, text } = context
    const { nameOf, people, valueAt } = describeCohorts(retention, context)
    const content = describeMark(data, active, locale, text)
    const cohorts = new Map(retention.cohorts.map((cohort) => [nameOf(cohort.name), cohort]))
    return {
      ...content,
      rows: content.rows.map((row) => {
        const cohort = cohorts.get(row.name)!
        if (valueAt(cohort, active.index) === null) return row
        const count = people(cohort, active.index)
        return { ...row, change: row.change ? `${count}, ${row.change}` : count }
      }),
    }
  },
})

export const RetentionCurveChart = (props: RetentionCurveChartProps): ReactElement => (
  <PlottedChart kind={retentionCurve} props={props} />
)
