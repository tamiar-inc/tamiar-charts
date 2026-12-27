import type { AreaSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { areaMarks } from './line-marks.ts'
import { plotted } from './plotted-chart.ts'
import { type SeriesExtras, seriesKind } from './series-kind.ts'

export type AreaChartProps = Omit<AreaSpec, 'type'> & SeriesExtras

const area = /* @__PURE__ */ seriesKind('area', areaMarks)

export const AreaChart: ChartComponent<AreaChartProps> = /* @__PURE__ */ plotted(area)
