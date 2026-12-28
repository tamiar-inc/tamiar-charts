import { readMetricTree } from '../core/read-graph.ts'
import type { MetricTreeSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { drawMetricCards } from '../view/metric-cards.ts'
import { arrangeMetricTree, metricTreeHeight } from './arrange-metric-tree.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type MetricTreeChartProps = Omit<MetricTreeSpec, 'type'> & SelectExtras<GraphSelection>

export const metricTreeKind = /* @__PURE__ */ metricKind({
  type: 'metric-tree',
  drawCards: drawMetricCards,
  readProps: readMetricTree,
  isFromRoot: true,
  heightOf: metricTreeHeight,
  arrange: arrangeMetricTree,
})

export const MetricTreeChart: ChartComponent<MetricTreeChartProps> =
  /* @__PURE__ */ plotted(metricTreeKind)
