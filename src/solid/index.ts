import * as core from '../index.ts'
import { type SolidProps, toSolid } from './component.ts'

export { ChartProvider, type ChartProviderProps } from './provider.ts'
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

export type ChartProps = SolidProps<core.ChartProps>
export type AreaChartProps = SolidProps<core.AreaChartProps>
export type BarChartProps = SolidProps<core.BarChartProps>
export type BoxplotChartProps = SolidProps<core.BoxplotChartProps>
export type DonutChartProps = SolidProps<core.DonutChartProps>
export type FunnelChartProps = SolidProps<core.FunnelChartProps>
export type FunnelFlowChartProps = SolidProps<core.FunnelFlowChartProps>
export type HeatmapChartProps = SolidProps<core.HeatmapChartProps>
export type HistogramChartProps = SolidProps<core.HistogramChartProps>
export type KpiChartProps = SolidProps<core.KpiChartProps>
export type LifecycleBarChartProps = SolidProps<core.LifecycleBarChartProps>
export type LineChartProps = SolidProps<core.LineChartProps>
export type MapChartProps = SolidProps<core.MapChartProps>
export type MetricTreeChartProps = SolidProps<core.MetricTreeChartProps>
export type NetworkChartProps = SolidProps<core.NetworkChartProps>
export type PieChartProps = SolidProps<core.PieChartProps>
export type ProportionBarChartProps = SolidProps<core.ProportionBarChartProps>
export type RetentionCurveChartProps = SolidProps<core.RetentionCurveChartProps>
export type RetentionHeatmapChartProps = SolidProps<core.RetentionHeatmapChartProps>
export type SankeyChartProps = SolidProps<core.SankeyChartProps>
export type ScatterChartProps = SolidProps<core.ScatterChartProps>
export type SlopeChartProps = SolidProps<core.SlopeChartProps>
export type TableChartProps = SolidProps<core.TableChartProps>
export type TreeChartProps = SolidProps<core.TreeChartProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toSolid(core.Chart)
export const AreaChart = /* @__PURE__ */ toSolid(core.AreaChart)
export const BarChart = /* @__PURE__ */ toSolid(core.BarChart)
export const BoxplotChart = /* @__PURE__ */ toSolid(core.BoxplotChart)
export const DonutChart = /* @__PURE__ */ toSolid(core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toSolid(core.FunnelChart)
export const FunnelFlowChart = /* @__PURE__ */ toSolid(core.FunnelFlowChart)
export const HeatmapChart = /* @__PURE__ */ toSolid(core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toSolid(core.HistogramChart)
export const KpiChart = /* @__PURE__ */ toSolid(core.KpiChart)
export const LifecycleBarChart = /* @__PURE__ */ toSolid(core.LifecycleBarChart)
export const LineChart = /* @__PURE__ */ toSolid(core.LineChart)
export const MapChart = /* @__PURE__ */ toSolid(core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toSolid(core.MetricTreeChart)
export const NetworkChart = /* @__PURE__ */ toSolid(core.NetworkChart)
export const PieChart = /* @__PURE__ */ toSolid(core.PieChart)
export const ProportionBarChart = /* @__PURE__ */ toSolid(core.ProportionBarChart)
export const RetentionCurveChart = /* @__PURE__ */ toSolid(core.RetentionCurveChart)
export const RetentionHeatmapChart = /* @__PURE__ */ toSolid(core.RetentionHeatmapChart)
export const SankeyChart = /* @__PURE__ */ toSolid(core.SankeyChart)
export const ScatterChart = /* @__PURE__ */ toSolid(core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toSolid(core.SlopeChart)
export const TableChart = /* @__PURE__ */ toSolid(core.TableChart)
export const TreeChart = /* @__PURE__ */ toSolid(core.TreeChart)
