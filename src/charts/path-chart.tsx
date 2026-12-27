import type { ReactElement } from 'react'
import type { PathSpec } from '../schema/specs.ts'
import { flowKind } from './flow-kind.tsx'
import type { GraphSelection } from './graph.tsx'
import { PlottedChart, type SelectExtras } from './plotted-chart.tsx'

export type PathChartProps = Omit<PathSpec, 'type'> & SelectExtras<GraphSelection>

const path = /* @__PURE__ */ flowKind('path')

export const PathChart = (props: PathChartProps): ReactElement => (
  <PlottedChart kind={path} props={props} />
)
