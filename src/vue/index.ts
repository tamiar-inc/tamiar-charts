import * as core from '../index.ts'
import { toVue } from './component.ts'

export { ChartProvider, type ChartProviderProps } from './provider.ts'
export type {
  AreaChartProps,
  BarChartProps,
  BoxChartProps,
  BoxSelection,
  CellSelection,
  ChartProps,
  ChartSpec,
  ChartText,
  ChartType,
  DonutChartProps,
  FunnelChartProps,
  GraphChartProps,
  GraphSelection,
  HeatmapChartProps,
  HistogramChartProps,
  JourneyChartProps,
  LifecycleChartProps,
  LineChartProps,
  MapChartProps,
  MetricTreeChartProps,
  NumberChartProps,
  PartSelection,
  PathChartProps,
  PieChartProps,
  PointSelection,
  ProportionChartProps,
  RetentionChartProps,
  RetentionCurveChartProps,
  ScatterChartProps,
  Selection,
  SlopeChartProps,
  StickinessChartProps,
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
export const BoxChart = /* @__PURE__ */ toVue('BoxChart', core.BoxChart)
export const DonutChart = /* @__PURE__ */ toVue('DonutChart', core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toVue('FunnelChart', core.FunnelChart)
export const GraphChart = /* @__PURE__ */ toVue('GraphChart', core.GraphChart)
export const HeatmapChart = /* @__PURE__ */ toVue('HeatmapChart', core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toVue('HistogramChart', core.HistogramChart)
export const JourneyChart = /* @__PURE__ */ toVue('JourneyChart', core.JourneyChart)
export const LifecycleChart = /* @__PURE__ */ toVue('LifecycleChart', core.LifecycleChart)
export const LineChart = /* @__PURE__ */ toVue('LineChart', core.LineChart)
export const MapChart = /* @__PURE__ */ toVue('MapChart', core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toVue('MetricTreeChart', core.MetricTreeChart)
export const NumberChart = /* @__PURE__ */ toVue('NumberChart', core.NumberChart)
export const PathChart = /* @__PURE__ */ toVue('PathChart', core.PathChart)
export const PieChart = /* @__PURE__ */ toVue('PieChart', core.PieChart)
export const ProportionChart = /* @__PURE__ */ toVue('ProportionChart', core.ProportionChart)
export const RetentionChart = /* @__PURE__ */ toVue('RetentionChart', core.RetentionChart)
export const RetentionCurveChart = /* @__PURE__ */ toVue(
  'RetentionCurveChart',
  core.RetentionCurveChart,
)
export const ScatterChart = /* @__PURE__ */ toVue('ScatterChart', core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toVue('SlopeChart', core.SlopeChart)
export const StickinessChart = /* @__PURE__ */ toVue('StickinessChart', core.StickinessChart)
export const TableChart = /* @__PURE__ */ toVue('TableChart', core.TableChart)
export const TreeChart = /* @__PURE__ */ toVue('TreeChart', core.TreeChart)
