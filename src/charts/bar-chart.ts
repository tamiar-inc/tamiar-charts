import type { BarSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { barMarks } from './bar-marks.ts'
import { plotted } from './plotted-chart.ts'
import { type SeriesExtras, seriesKind } from './series-kind.ts'

export type BarChartProps = Omit<BarSpec, 'type'> & SeriesExtras

const bar = /* @__PURE__ */ seriesKind('bar', barMarks)

export const BarChart: ChartComponent<BarChartProps> = /* @__PURE__ */ plotted(bar)
