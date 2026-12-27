import { type LifecycleStage, readLifecycle } from '../core/read-presets.ts'
import type { LifecycleSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { barMarks } from './bar-marks.ts'
import { plotted } from './plotted-chart.ts'
import { presetKind, type SeriesExtras } from './series-kind.ts'

export type LifecycleChartProps = Omit<LifecycleSpec, 'type'> & SeriesExtras

/** Stacked bars, with the people who left below the axis. */
export const lifecycle = /* @__PURE__ */ presetKind({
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
  // Who is active and who left are two numbers, so there is no total to leave a value out of.
  adapt: (data, _options, { text }) => ({
    ...data,
    totals: null,
    notes: data.notes.map((note) => (note === text.missingInTotal ? text.missingInBars : note)),
  }),
})

export const LifecycleChart: ChartComponent<LifecycleChartProps> =
  /* @__PURE__ */ plotted(lifecycle)
