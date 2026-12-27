import type { TreeSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type TreeChartProps = Omit<TreeSpec, 'type'> & SelectExtras<GraphSelection>

const tree = /* @__PURE__ */ metricKind('tree')

export const TreeChart: ChartComponent<TreeChartProps> = /* @__PURE__ */ plotted(tree)
