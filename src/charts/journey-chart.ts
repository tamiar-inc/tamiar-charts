import type { JourneySpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { flowKind } from './flow-kind.ts'
import type { GraphSelection } from './graph.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type JourneyChartProps = Omit<JourneySpec, 'type'> & SelectExtras<GraphSelection>

const journey = /* @__PURE__ */ flowKind('journey')

export const JourneyChart: ChartComponent<JourneyChartProps> = /* @__PURE__ */ plotted(journey)
