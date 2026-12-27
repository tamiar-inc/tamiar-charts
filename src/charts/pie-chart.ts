import type { PieSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import type { PartExtras } from './parts-kind.ts'
import { pieKind } from './pie-kind.ts'
import { plotted } from './plotted-chart.ts'

export type PieChartProps = Omit<PieSpec, 'type'> & PartExtras

const pie = /* @__PURE__ */ pieKind('pie')

export const PieChart: ChartComponent<PieChartProps> = /* @__PURE__ */ plotted(pie)
