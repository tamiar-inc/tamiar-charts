import { readNetwork } from '../core/read-graph.ts'
import type { NetworkSpec } from '../schema/specs.ts'
import { drawCards } from '../view/cards.ts'
import type { ChartComponent } from '../view/chart.ts'
import { arrangeNetwork, networkHeight } from './arrange-network.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type NetworkChartProps = Omit<NetworkSpec, 'type'> & SelectExtras<GraphSelection>

export const networkKind = /* @__PURE__ */ metricKind({
  type: 'network',
  drawCards,
  readProps: readNetwork,
  isFromRoot: false,
  heightOf: networkHeight,
  arrange: arrangeNetwork,
})

export const NetworkChart: ChartComponent<NetworkChartProps> = /* @__PURE__ */ plotted(networkKind)
