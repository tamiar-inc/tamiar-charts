import type { PathSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { flowKind } from './flow-kind.ts'
import type { GraphSelection } from './graph.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type PathChartProps = Omit<PathSpec, 'type'> & SelectExtras<GraphSelection>

const path = /* @__PURE__ */ flowKind('path')

export const PathChart: ChartComponent<PathChartProps> = /* @__PURE__ */ plotted(path)
