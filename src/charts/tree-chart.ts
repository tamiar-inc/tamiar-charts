import { readTree } from '../core/read-graph.ts'
import type { TreeSpec } from '../schema/specs.ts'
import { drawCards } from '../view/cards.ts'
import type { ChartComponent } from '../view/chart.ts'
import { arrangeTree, treeHeight } from './arrange-tree.ts'
import type { GraphSelection } from './graph.ts'
import { metricKind } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type TreeChartProps = Omit<TreeSpec, 'type'> & SelectExtras<GraphSelection>

export const treeKind = /* @__PURE__ */ metricKind({
  type: 'tree',
  drawCards,
  readProps: readTree,
  isFromRoot: true,
  heightOf: treeHeight,
  arrange: arrangeTree,
})

export const TreeChart: ChartComponent<TreeChartProps> = /* @__PURE__ */ plotted(treeKind)
