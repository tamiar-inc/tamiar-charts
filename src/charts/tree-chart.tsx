import type { ReactElement } from 'react'
import type { TreeSpec } from '../schema/specs.ts'
import type { GraphSelection } from './graph.tsx'
import { metricKind } from './metric-kind.tsx'
import { PlottedChart, type SelectExtras } from './plotted-chart.tsx'

export type TreeChartProps = Omit<TreeSpec, 'type'> & SelectExtras<GraphSelection>

const tree = /* @__PURE__ */ metricKind('tree')

export const TreeChart = (props: TreeChartProps): ReactElement => (
  <PlottedChart kind={tree} props={props} />
)
