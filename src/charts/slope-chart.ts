import type { SlopeSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { lineMarks } from './line-marks.ts'
import { plotted } from './plotted-chart.ts'
import { type SeriesExtras, seriesKind } from './series-kind.ts'

export type SlopeChartProps = Omit<SlopeSpec, 'type'> & SeriesExtras

const slope = /* @__PURE__ */ seriesKind('slope', lineMarks)

export const SlopeChart: ChartComponent<SlopeChartProps> = /* @__PURE__ */ plotted(slope)
