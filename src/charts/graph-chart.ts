import type { GraphSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type GraphChartProps = Omit<GraphSpec, 'type'> & SelectExtras<GraphSelection>

const graph = /* @__PURE__ */ metricKind('graph')

export const GraphChart: ChartComponent<GraphChartProps> = /* @__PURE__ */ plotted(graph)
