import * as core from '../index.ts'
import { toVue } from './component.ts'

export { ChartProvider, type ChartProviderProps } from './provider.ts'
export type {
  AreaChartProps,
  BarChartProps,
  BoxSelection,
  BoxplotChartProps,
  CellSelection,
  ChartProps,
  ChartSpec,
  ChartText,
  ChartType,
  CountrySelection,
  DonutChartProps,
  FunnelChartProps,
  FunnelFlowChartProps,
  GraphSelection,
  HeatmapChartProps,
  HistogramChartProps,
  KpiChartProps,
  LifecycleBarChartProps,
  LineChartProps,
  MapChartProps,
  MetricTreeChartProps,
  NetworkChartProps,
  PartSelection,
  PieChartProps,
  PointSelection,
  ProportionBarChartProps,
  RetentionCurveChartProps,
  RetentionHeatmapChartProps,
  SankeyChartProps,
  ScatterChartProps,
  Selection,
  SlopeChartProps,
  TableChartProps,
  Theme,
  ThemeColor,
  ThemeMode,
  TreeChartProps,
} from '../index.ts'

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toVue('Chart', core.Chart)
export const AreaChart = /* @__PURE__ */ toVue('AreaChart', core.AreaChart)
export const BarChart = /* @__PURE__ */ toVue('BarChart', core.BarChart)
export const BoxplotChart = /* @__PURE__ */ toVue('BoxplotChart', core.BoxplotChart)
export const DonutChart = /* @__PURE__ */ toVue('DonutChart', core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toVue('FunnelChart', core.FunnelChart)
export const FunnelFlowChart = /* @__PURE__ */ toVue('FunnelFlowChart', core.FunnelFlowChart)
export const HeatmapChart = /* @__PURE__ */ toVue('HeatmapChart', core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toVue('HistogramChart', core.HistogramChart)
export const KpiChart = /* @__PURE__ */ toVue('KpiChart', core.KpiChart)
export const LifecycleBarChart = /* @__PURE__ */ toVue('LifecycleBarChart', core.LifecycleBarChart)
export const LineChart = /* @__PURE__ */ toVue('LineChart', core.LineChart)
export const MapChart = /* @__PURE__ */ toVue('MapChart', core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toVue('MetricTreeChart', core.MetricTreeChart)
export const NetworkChart = /* @__PURE__ */ toVue('NetworkChart', core.NetworkChart)
export const PieChart = /* @__PURE__ */ toVue('PieChart', core.PieChart)
export const ProportionBarChart = /* @__PURE__ */ toVue(
  'ProportionBarChart',
  core.ProportionBarChart,
)
export const RetentionCurveChart = /* @__PURE__ */ toVue(
  'RetentionCurveChart',
  core.RetentionCurveChart,
)
export const RetentionHeatmapChart = /* @__PURE__ */ toVue(
  'RetentionHeatmapChart',
  core.RetentionHeatmapChart,
)
export const SankeyChart = /* @__PURE__ */ toVue('SankeyChart', core.SankeyChart)
export const ScatterChart = /* @__PURE__ */ toVue('ScatterChart', core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toVue('SlopeChart', core.SlopeChart)
export const TableChart = /* @__PURE__ */ toVue('TableChart', core.TableChart)
export const TreeChart = /* @__PURE__ */ toVue('TreeChart', core.TreeChart)
