import type { FunnelFlowSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { flowKind } from './flow-kind.ts'
import type { GraphSelection } from './graph.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type FunnelFlowChartProps = Omit<FunnelFlowSpec, 'type'> & SelectExtras<GraphSelection>

const funnelFlow = /* @__PURE__ */ flowKind('funnel-flow')

export const FunnelFlowChart: ChartComponent<FunnelFlowChartProps> =
  /* @__PURE__ */ plotted(funnelFlow)
