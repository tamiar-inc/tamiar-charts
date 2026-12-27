import type { ReactElement } from 'react'
import { type LifecycleStage, readLifecycle } from '../core/read-presets.ts'
import type { LifecycleSpec } from '../schema/specs.ts'
import { barMarks } from './bar-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { presetKind, type SeriesExtras } from './series-kind.tsx'

export type LifecycleChartProps = Omit<LifecycleSpec, 'type'> & SeriesExtras

/** Stacked bars, with the people who left below the axis. */
const lifecycle = /* @__PURE__ */ presetKind({
  type: 'lifecycle',
  marksOf: barMarks,
  read(spec, { loading, text }) {
    const { options, issues } = readLifecycle(spec, loading)
    const series = options.series.map((item) => ({
      ...item,
      label: text.stages[item.name as LifecycleStage],
    }))
    return { options: { ...options, series }, issues }
  },
  // Who is active and who left are two numbers.
  adapt: (data) => ({ ...data, totals: null, notes: [] }),
})

export const LifecycleChart = (props: LifecycleChartProps): ReactElement => (
  <PlottedChart kind={lifecycle} props={props} />
)
