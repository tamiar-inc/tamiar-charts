import type { ReactElement } from 'react'
import type { JourneySpec } from '../schema/specs.ts'
import { flowKind } from './flow-kind.tsx'
import type { GraphSelection } from './graph.tsx'
import { PlottedChart, type SelectExtras } from './plotted-chart.tsx'

export type JourneyChartProps = Omit<JourneySpec, 'type'> & SelectExtras<GraphSelection>

const journey = /* @__PURE__ */ flowKind('journey')

export const JourneyChart = (props: JourneyChartProps): ReactElement => (
  <PlottedChart kind={journey} props={props} />
)
