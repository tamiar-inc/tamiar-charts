import type { ComponentType, ReactElement } from 'react'
import { AreaChart } from './charts/area-chart.tsx'
import { BarChart } from './charts/bar-chart.tsx'
import { LifecycleChart } from './charts/lifecycle-chart.tsx'
import { LineChart } from './charts/line-chart.tsx'
import { NumberChart } from './charts/number-chart.tsx'
import type { SeriesExtras } from './charts/series-kind.tsx'
import { SlopeChart } from './charts/slope-chart.tsx'
import { StickinessChart } from './charts/stickiness-chart.tsx'
import { type BinExtras, HistogramChart } from './charts/histogram-chart.tsx'
import { BoxChart, type BoxExtras } from './charts/box-chart.tsx'
import { type PointExtras, ScatterChart } from './charts/scatter-chart.tsx'
import { DonutChart } from './charts/donut-chart.tsx'
import { FunnelChart } from './charts/funnel-chart.tsx'
import { PieChart } from './charts/pie-chart.tsx'
import { ProportionChart } from './charts/proportion-chart.tsx'
import type { PartExtras } from './charts/parts-kind.tsx'
import { type CellExtras, HeatmapChart } from './charts/heatmap-chart.tsx'
import { RetentionChart } from './charts/retention-chart.tsx'
import { RetentionCurveChart } from './charts/retention-curve-chart.tsx'
import { MapChart } from './charts/map-chart.tsx'
import type { GraphSelection } from './charts/graph.tsx'
import { GraphChart } from './charts/graph-chart.tsx'
import { TableChart } from './charts/table-chart.tsx'
import { TreeChart } from './charts/tree-chart.tsx'
import { JourneyChart } from './charts/journey-chart.tsx'
import { PathChart } from './charts/path-chart.tsx'
import type { SelectExtras } from './charts/plotted-chart.tsx'
import type { Issue } from './core/issue.ts'
import { type Props, readFrame } from './core/read.ts'
import { type ChartExtras, Frame, type Problem } from './parts/frame.tsx'
import { errorMessage } from './parts/guard.tsx'
import { useChartConfig } from './parts/provider.tsx'
import type { ChartSpec, ChartType } from './schema/specs.ts'

/** What onSelect gives, by type. */
type Extras = Record<
  'line' | 'area' | 'bar' | 'slope' | 'lifecycle' | 'stickiness' | 'retention' | 'retention-curve',
  SeriesExtras
> &
  Record<'path' | 'journey' | 'tree' | 'graph', SelectExtras<GraphSelection>> &
  Record<'pie' | 'donut' | 'proportion' | 'map' | 'funnel', PartExtras> & {
    number: ChartExtras
    table: ChartExtras
    scatter: PointExtras
    box: BoxExtras
    histogram: BinExtras
    heatmap: CellExtras
  }

export type ChartProps = {
  [Type in ChartType]: Extract<ChartSpec, { type: Type }> & Extras[Type]
}[ChartType]

const charts: { [Type in ChartType]: ComponentType<Extract<ChartProps, { type: Type }>> } = {
  line: LineChart,
  area: AreaChart,
  bar: BarChart,
  slope: SlopeChart,
  number: NumberChart,
  lifecycle: LifecycleChart,
  stickiness: StickinessChart,
  pie: PieChart,
  donut: DonutChart,
  proportion: ProportionChart,
  map: MapChart,
  funnel: FunnelChart,
  scatter: ScatterChart,
  box: BoxChart,
  histogram: HistogramChart,
  heatmap: HeatmapChart,
  retention: RetentionChart,
  'retention-curve': RetentionCurveChart,
  path: PathChart,
  journey: JourneyChart,
  tree: TreeChart,
  graph: GraphChart,
  table: TableChart,
}

/** Draws any spec; each type is also a component of its own with the same props. */
export function Chart(props: ChartProps): ReactElement {
  if (!Object.hasOwn(charts, props.type)) return <UnknownChart {...props} />
  const Type = charts[props.type] as ComponentType<ChartProps>
  return <Type {...props} />
}

function UnknownChart({ type, ...extras }: { type: unknown } & ChartExtras): ReactElement {
  const { text } = useChartConfig()
  const loading = extras.loading === true
  const unknown: Issue = {
    path: 'type',
    message: `type is ${JSON.stringify(type) ?? 'missing'}`,
    fix: `Use one of ${Object.keys(charts).join(', ')}.`,
  }
  let problem: Problem | null = null
  if (extras.error) problem = { message: errorMessage(extras.error, text) }
  else if (!loading || type != null) problem = { message: text.error, fixes: [unknown] }
  return (
    <Frame
      options={readFrame(extras as Props)}
      type={text.error}
      text={text}
      loading={loading}
      problem={problem}
      empty
      defaultHeight={320}
      table={null}
      actions={extras.actions}
      className={extras.className}
    >
      {null}
    </Frame>
  )
}
