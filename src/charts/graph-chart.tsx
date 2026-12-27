import type { ReactElement } from 'react'
import type { GraphSpec } from '../schema/specs.ts'
import type { GraphSelection } from './graph.tsx'
import { metricKind } from './metric-kind.tsx'
import { PlottedChart, type SelectExtras } from './plotted-chart.tsx'

export type GraphChartProps = Omit<GraphSpec, 'type'> & SelectExtras<GraphSelection>

const graph = /* @__PURE__ */ metricKind('graph')

export const GraphChart = (props: GraphChartProps): ReactElement => (
  <PlottedChart kind={graph} props={props} />
)
