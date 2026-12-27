import type { DonutSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import type { PartExtras } from './parts-kind.ts'
import { pieKind } from './pie-kind.ts'
import { plotted } from './plotted-chart.ts'

export type DonutChartProps = Omit<DonutSpec, 'type'> & PartExtras

const donut = /* @__PURE__ */ pieKind('donut')

export const DonutChart: ChartComponent<DonutChartProps> = /* @__PURE__ */ plotted(donut)
