import type { SankeySpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { flowKind } from './flow-kind.ts'
import type { GraphSelection } from './graph.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type SankeyChartProps = Omit<SankeySpec, 'type'> & SelectExtras<GraphSelection>

const sankey = /* @__PURE__ */ flowKind('sankey')

export const SankeyChart: ChartComponent<SankeyChartProps> = /* @__PURE__ */ plotted(sankey)
