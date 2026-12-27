import type { LineSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { lineMarks } from './line-marks.ts'
import { plotted } from './plotted-chart.ts'
import { type SeriesExtras, seriesKind } from './series-kind.ts'

export type LineChartProps = Omit<LineSpec, 'type'> & SeriesExtras

const line = /* @__PURE__ */ seriesKind('line', lineMarks)

export const LineChart: ChartComponent<LineChartProps> = /* @__PURE__ */ plotted(line)
