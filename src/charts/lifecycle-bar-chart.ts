import { type LifecycleStage, readLifecycle } from '../core/read-presets.ts'
import type { LifecycleBarSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { barMarks } from './bar-marks.ts'
import { plotted } from './plotted-chart.ts'
import { presetKind, type SeriesExtras } from './series-kind.ts'

export type LifecycleBarChartProps = Omit<LifecycleBarSpec, 'type'> & SeriesExtras

/** Stacked bars, with the people who left below the axis. */
export const lifecycleBar = /* @__PURE__ */ presetKind({
  type: 'lifecycle-bar',
  marksOf: barMarks,
  read(spec, { loading, text }) {
    const { options, issues } = readLifecycle(spec, loading)
    const series = options.series.map((item) => ({
      ...item,
      label: text.stages[item.name as LifecycleStage],
    }))
    return { options: { ...options, series }, issues }
  },
  // Who is active and who left are two numbers, so there is no total to leave a value out of.
  adapt: (data, _options, { text }) => ({
    ...data,
    totals: null,
    notes: data.notes.map((note) => (note === text.missingInTotal ? text.missingInBars : note)),
  }),
})

export const LifecycleBarChart: ChartComponent<LifecycleBarChartProps> =
  /* @__PURE__ */ plotted(lifecycleBar)
