import * as core from '../index.ts'
import { toReact, type WithActions } from './component.tsx'

export { ChartProvider, type ChartProviderProps } from './provider.tsx'
export type {
  BoxSelection,
  CellSelection,
  ChartSpec,
  ChartText,
  ChartType,
  CountrySelection,
  GraphSelection,
  PartSelection,
  PointSelection,
  Selection,
  Theme,
  ThemeColor,
  ThemeMode,
} from '../index.ts'

export type ChartProps = WithActions<core.ChartProps>
export type AreaChartProps = WithActions<core.AreaChartProps>
export type BarChartProps = WithActions<core.BarChartProps>
export type BoxplotChartProps = WithActions<core.BoxplotChartProps>
export type DonutChartProps = WithActions<core.DonutChartProps>
export type FunnelChartProps = WithActions<core.FunnelChartProps>
export type FunnelFlowChartProps = WithActions<core.FunnelFlowChartProps>
export type HeatmapChartProps = WithActions<core.HeatmapChartProps>
export type HistogramChartProps = WithActions<core.HistogramChartProps>
export type KpiChartProps = WithActions<core.KpiChartProps>
export type LifecycleBarChartProps = WithActions<core.LifecycleBarChartProps>
export type LineChartProps = WithActions<core.LineChartProps>
export type MapChartProps = WithActions<core.MapChartProps>
export type MetricTreeChartProps = WithActions<core.MetricTreeChartProps>
export type NetworkChartProps = WithActions<core.NetworkChartProps>
export type PieChartProps = WithActions<core.PieChartProps>
export type ProportionBarChartProps = WithActions<core.ProportionBarChartProps>
export type RetentionCurveChartProps = WithActions<core.RetentionCurveChartProps>
export type RetentionHeatmapChartProps = WithActions<core.RetentionHeatmapChartProps>
export type SankeyChartProps = WithActions<core.SankeyChartProps>
export type ScatterChartProps = WithActions<core.ScatterChartProps>
export type SlopeChartProps = WithActions<core.SlopeChartProps>
export type TableChartProps = WithActions<core.TableChartProps>
export type TreeChartProps = WithActions<core.TreeChartProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toReact('Chart', core.Chart)
export const AreaChart = /* @__PURE__ */ toReact('AreaChart', core.AreaChart)
export const BarChart = /* @__PURE__ */ toReact('BarChart', core.BarChart)
export const BoxplotChart = /* @__PURE__ */ toReact('BoxplotChart', core.BoxplotChart)
export const DonutChart = /* @__PURE__ */ toReact('DonutChart', core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toReact('FunnelChart', core.FunnelChart)
export const FunnelFlowChart = /* @__PURE__ */ toReact('FunnelFlowChart', core.FunnelFlowChart)
export const HeatmapChart = /* @__PURE__ */ toReact('HeatmapChart', core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toReact('HistogramChart', core.HistogramChart)
export const KpiChart = /* @__PURE__ */ toReact('KpiChart', core.KpiChart)
export const LifecycleBarChart = /* @__PURE__ */ toReact(
  'LifecycleBarChart',
  core.LifecycleBarChart,
)
export const LineChart = /* @__PURE__ */ toReact('LineChart', core.LineChart)
export const MapChart = /* @__PURE__ */ toReact('MapChart', core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toReact('MetricTreeChart', core.MetricTreeChart)
export const NetworkChart = /* @__PURE__ */ toReact('NetworkChart', core.NetworkChart)
export const PieChart = /* @__PURE__ */ toReact('PieChart', core.PieChart)
export const ProportionBarChart = /* @__PURE__ */ toReact(
  'ProportionBarChart',
  core.ProportionBarChart,
)
export const RetentionCurveChart = /* @__PURE__ */ toReact(
  'RetentionCurveChart',
  core.RetentionCurveChart,
)
export const RetentionHeatmapChart = /* @__PURE__ */ toReact(
  'RetentionHeatmapChart',
  core.RetentionHeatmapChart,
)
export const SankeyChart = /* @__PURE__ */ toReact('SankeyChart', core.SankeyChart)
export const ScatterChart = /* @__PURE__ */ toReact('ScatterChart', core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toReact('SlopeChart', core.SlopeChart)
export const TableChart = /* @__PURE__ */ toReact('TableChart', core.TableChart)
export const TreeChart = /* @__PURE__ */ toReact('TreeChart', core.TreeChart)
