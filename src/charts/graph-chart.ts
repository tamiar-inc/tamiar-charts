import { readRelations } from '../core/read-graph.ts'
import type { GraphSpec } from '../schema/specs.ts'
import { drawCards } from '../view/cards.ts'
import type { ChartComponent } from '../view/chart.ts'
import { arrangeGraph, graphHeight } from './arrange-graph.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type GraphChartProps = Omit<GraphSpec, 'type'> & SelectExtras<GraphSelection>

export const graphKind = /* @__PURE__ */ metricKind({
  type: 'graph',
  drawCards,
  readProps: readRelations,
  isFromRoot: false,
  heightOf: graphHeight,
  arrange: arrangeGraph,
})

export const GraphChart: ChartComponent<GraphChartProps> = /* @__PURE__ */ plotted(graphKind)
