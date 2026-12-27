import * as core from '../index.ts'
import { type SolidProps, toSolid } from './component.ts'

export { ChartProvider, type ChartProviderProps } from './provider.ts'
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

export type ChartProps = SolidProps<core.ChartProps>
export type AreaChartProps = SolidProps<core.AreaChartProps>
export type BarChartProps = SolidProps<core.BarChartProps>
export type BoxChartProps = SolidProps<core.BoxChartProps>
export type DonutChartProps = SolidProps<core.DonutChartProps>
export type FunnelChartProps = SolidProps<core.FunnelChartProps>
export type GraphChartProps = SolidProps<core.GraphChartProps>
export type HeatmapChartProps = SolidProps<core.HeatmapChartProps>
export type HistogramChartProps = SolidProps<core.HistogramChartProps>
export type JourneyChartProps = SolidProps<core.JourneyChartProps>
export type LifecycleChartProps = SolidProps<core.LifecycleChartProps>
export type LineChartProps = SolidProps<core.LineChartProps>
export type MapChartProps = SolidProps<core.MapChartProps>
export type MetricTreeChartProps = SolidProps<core.MetricTreeChartProps>
export type NumberChartProps = SolidProps<core.NumberChartProps>
export type PathChartProps = SolidProps<core.PathChartProps>
export type PieChartProps = SolidProps<core.PieChartProps>
export type ProportionChartProps = SolidProps<core.ProportionChartProps>
export type RetentionChartProps = SolidProps<core.RetentionChartProps>
export type RetentionCurveChartProps = SolidProps<core.RetentionCurveChartProps>
export type ScatterChartProps = SolidProps<core.ScatterChartProps>
export type SlopeChartProps = SolidProps<core.SlopeChartProps>
export type StickinessChartProps = SolidProps<core.StickinessChartProps>
export type TableChartProps = SolidProps<core.TableChartProps>
export type TreeChartProps = SolidProps<core.TreeChartProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toSolid(core.Chart)
export const AreaChart = /* @__PURE__ */ toSolid(core.AreaChart)
export const BarChart = /* @__PURE__ */ toSolid(core.BarChart)
export const BoxChart = /* @__PURE__ */ toSolid(core.BoxChart)
export const DonutChart = /* @__PURE__ */ toSolid(core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toSolid(core.FunnelChart)
export const GraphChart = /* @__PURE__ */ toSolid(core.GraphChart)
export const HeatmapChart = /* @__PURE__ */ toSolid(core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toSolid(core.HistogramChart)
export const JourneyChart = /* @__PURE__ */ toSolid(core.JourneyChart)
export const LifecycleChart = /* @__PURE__ */ toSolid(core.LifecycleChart)
export const LineChart = /* @__PURE__ */ toSolid(core.LineChart)
export const MapChart = /* @__PURE__ */ toSolid(core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toSolid(core.MetricTreeChart)
export const NumberChart = /* @__PURE__ */ toSolid(core.NumberChart)
export const PathChart = /* @__PURE__ */ toSolid(core.PathChart)
export const PieChart = /* @__PURE__ */ toSolid(core.PieChart)
export const ProportionChart = /* @__PURE__ */ toSolid(core.ProportionChart)
export const RetentionChart = /* @__PURE__ */ toSolid(core.RetentionChart)
export const RetentionCurveChart = /* @__PURE__ */ toSolid(core.RetentionCurveChart)
export const ScatterChart = /* @__PURE__ */ toSolid(core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toSolid(core.SlopeChart)
export const StickinessChart = /* @__PURE__ */ toSolid(core.StickinessChart)
export const TableChart = /* @__PURE__ */ toSolid(core.TableChart)
export const TreeChart = /* @__PURE__ */ toSolid(core.TreeChart)
