import { AreaChart } from './charts/area-chart.ts'
import { BarChart } from './charts/bar-chart.ts'
import { LifecycleChart } from './charts/lifecycle-chart.ts'
import { LineChart } from './charts/line-chart.ts'
import { NumberChart } from './charts/number-chart.ts'
import type { SeriesExtras } from './charts/series-kind.ts'
import { SlopeChart } from './charts/slope-chart.ts'
import { StickinessChart } from './charts/stickiness-chart.ts'
import { type BinExtras, HistogramChart } from './charts/histogram-chart.ts'
import { BoxChart, type BoxExtras } from './charts/box-chart.ts'
import { type PointExtras, ScatterChart } from './charts/scatter-chart.ts'
import { DonutChart } from './charts/donut-chart.ts'
import { FunnelChart } from './charts/funnel-chart.ts'
import { PieChart } from './charts/pie-chart.ts'
import { ProportionChart } from './charts/proportion-chart.ts'
import type { PartExtras } from './charts/parts-kind.ts'
import { type CellExtras, HeatmapChart } from './charts/heatmap-chart.ts'
import { RetentionChart } from './charts/retention-chart.ts'
import { RetentionCurveChart } from './charts/retention-curve-chart.ts'
import { MapChart } from './charts/map-chart.ts'
import type { GraphSelection } from './charts/graph.ts'
import { GraphChart } from './charts/graph-chart.ts'
import { TableChart } from './charts/table-chart.ts'
import { MetricTreeChart } from './charts/metric-tree-chart.ts'
import { TreeChart } from './charts/tree-chart.ts'
import { JourneyChart } from './charts/journey-chart.ts'
import { PathChart } from './charts/path-chart.ts'
import type { SelectExtras } from './charts/plotted-chart.ts'
import { type HostProps, specOf } from './core/host-props.ts'
import type { Issue } from './core/issue.ts'
import { readFrame } from './core/read.ts'
import type { ChartSpec, ChartType } from './schema/specs.ts'
import type { ChartComponent } from './view/chart.ts'
import { createFrame } from './view/frame.ts'

/** What onSelect gives, by type. */
type Extras = Record<
  'line' | 'area' | 'bar' | 'slope' | 'lifecycle' | 'stickiness' | 'retention' | 'retention-curve',
  SeriesExtras
> &
  Record<'path' | 'journey' | 'metric-tree' | 'tree' | 'graph', SelectExtras<GraphSelection>> &
  Record<'pie' | 'donut' | 'proportion' | 'map' | 'funnel', PartExtras> & {
    number: HostProps
    table: HostProps
    scatter: PointExtras
    box: BoxExtras
    histogram: BinExtras
    heatmap: CellExtras
  }

export type ChartProps = {
  [Type in ChartType]: Extract<ChartSpec, { type: Type }> & Extras[Type]
}[ChartType]

const charts: { [Type in ChartType]: ChartComponent<Extract<ChartProps, { type: Type }>> } = {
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
  'metric-tree': MetricTreeChart,
  tree: TreeChart,
  graph: GraphChart,
  table: TableChart,
}

const HEIGHT = 320

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart: ChartComponent<ChartProps> = {
  type: null,
  height: HEIGHT,
  resolve: ({ type }) =>
    Object.hasOwn(charts, type) ? (charts[type] as ChartComponent<ChartProps>) : unknownChart,
  create: (host) => unknownChart.create(host),
}

const unknownChart: ChartComponent<ChartProps> = {
  type: null,
  height: HEIGHT,
  create(host) {
    const frame = createFrame(host)
    return {
      render(props, { text }) {
        const type: unknown = props.type
        const loading = props.loading === true
        const unknown: Issue = {
          path: 'type',
          message: `type is ${JSON.stringify(type) ?? 'missing'}`,
          fix: `Use one of ${Object.keys(charts).join(', ')}.`,
        }
        return frame({
          options: readFrame(specOf(props)),
          type: text.error,
          text,
          loading,
          problem: loading && type == null ? null : { message: text.error, fixes: [unknown] },
          empty: true,
          defaultHeight: HEIGHT,
          table: null,
          className: props.className,
        })
      },
    }
  },
}
