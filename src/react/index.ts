import * as core from '../index.ts'
import { toReact, type WithActions } from './component.tsx'

export { ChartProvider, type ChartProviderProps } from './provider.tsx'
export type {
  BoxSelection,
  CellSelection,
  ChartSpec,
  ChartText,
  ChartType,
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
export type BoxChartProps = WithActions<core.BoxChartProps>
export type DonutChartProps = WithActions<core.DonutChartProps>
export type FunnelChartProps = WithActions<core.FunnelChartProps>
export type GraphChartProps = WithActions<core.GraphChartProps>
export type HeatmapChartProps = WithActions<core.HeatmapChartProps>
export type HistogramChartProps = WithActions<core.HistogramChartProps>
export type JourneyChartProps = WithActions<core.JourneyChartProps>
export type LifecycleChartProps = WithActions<core.LifecycleChartProps>
export type LineChartProps = WithActions<core.LineChartProps>
export type MapChartProps = WithActions<core.MapChartProps>
export type MetricTreeChartProps = WithActions<core.MetricTreeChartProps>
export type NumberChartProps = WithActions<core.NumberChartProps>
export type PathChartProps = WithActions<core.PathChartProps>
export type PieChartProps = WithActions<core.PieChartProps>
export type ProportionChartProps = WithActions<core.ProportionChartProps>
export type RetentionChartProps = WithActions<core.RetentionChartProps>
export type RetentionCurveChartProps = WithActions<core.RetentionCurveChartProps>
export type ScatterChartProps = WithActions<core.ScatterChartProps>
export type SlopeChartProps = WithActions<core.SlopeChartProps>
export type StickinessChartProps = WithActions<core.StickinessChartProps>
export type TableChartProps = WithActions<core.TableChartProps>
export type TreeChartProps = WithActions<core.TreeChartProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toReact('Chart', core.Chart)
export const AreaChart = /* @__PURE__ */ toReact('AreaChart', core.AreaChart)
export const BarChart = /* @__PURE__ */ toReact('BarChart', core.BarChart)
export const BoxChart = /* @__PURE__ */ toReact('BoxChart', core.BoxChart)
export const DonutChart = /* @__PURE__ */ toReact('DonutChart', core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toReact('FunnelChart', core.FunnelChart)
export const GraphChart = /* @__PURE__ */ toReact('GraphChart', core.GraphChart)
export const HeatmapChart = /* @__PURE__ */ toReact('HeatmapChart', core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toReact('HistogramChart', core.HistogramChart)
export const JourneyChart = /* @__PURE__ */ toReact('JourneyChart', core.JourneyChart)
export const LifecycleChart = /* @__PURE__ */ toReact('LifecycleChart', core.LifecycleChart)
export const LineChart = /* @__PURE__ */ toReact('LineChart', core.LineChart)
export const MapChart = /* @__PURE__ */ toReact('MapChart', core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toReact('MetricTreeChart', core.MetricTreeChart)
export const NumberChart = /* @__PURE__ */ toReact('NumberChart', core.NumberChart)
export const PathChart = /* @__PURE__ */ toReact('PathChart', core.PathChart)
export const PieChart = /* @__PURE__ */ toReact('PieChart', core.PieChart)
export const ProportionChart = /* @__PURE__ */ toReact('ProportionChart', core.ProportionChart)
export const RetentionChart = /* @__PURE__ */ toReact('RetentionChart', core.RetentionChart)
export const RetentionCurveChart = /* @__PURE__ */ toReact(
  'RetentionCurveChart',
  core.RetentionCurveChart,
)
export const ScatterChart = /* @__PURE__ */ toReact('ScatterChart', core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toReact('SlopeChart', core.SlopeChart)
export const StickinessChart = /* @__PURE__ */ toReact('StickinessChart', core.StickinessChart)
export const TableChart = /* @__PURE__ */ toReact('TableChart', core.TableChart)
export const TreeChart = /* @__PURE__ */ toReact('TreeChart', core.TreeChart)
