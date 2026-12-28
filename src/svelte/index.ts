import * as core from '../index.ts'
import type { Component } from 'svelte'
import ChartProviderView from './chart-provider.svelte'
import { type ChartProviderProps, type SvelteProps, toSvelte } from './component.ts'

export type { ChartProviderProps }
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

export type ChartProps = SvelteProps<core.ChartProps>
export type AreaChartProps = SvelteProps<core.AreaChartProps>
export type BarChartProps = SvelteProps<core.BarChartProps>
export type BoxplotChartProps = SvelteProps<core.BoxplotChartProps>
export type DonutChartProps = SvelteProps<core.DonutChartProps>
export type FunnelChartProps = SvelteProps<core.FunnelChartProps>
export type FunnelFlowChartProps = SvelteProps<core.FunnelFlowChartProps>
export type HeatmapChartProps = SvelteProps<core.HeatmapChartProps>
export type HistogramChartProps = SvelteProps<core.HistogramChartProps>
export type KpiChartProps = SvelteProps<core.KpiChartProps>
export type LifecycleBarChartProps = SvelteProps<core.LifecycleBarChartProps>
export type LineChartProps = SvelteProps<core.LineChartProps>
export type MapChartProps = SvelteProps<core.MapChartProps>
export type MetricTreeChartProps = SvelteProps<core.MetricTreeChartProps>
export type NetworkChartProps = SvelteProps<core.NetworkChartProps>
export type PieChartProps = SvelteProps<core.PieChartProps>
export type ProportionBarChartProps = SvelteProps<core.ProportionBarChartProps>
export type RetentionCurveChartProps = SvelteProps<core.RetentionCurveChartProps>
export type RetentionHeatmapChartProps = SvelteProps<core.RetentionHeatmapChartProps>
export type SankeyChartProps = SvelteProps<core.SankeyChartProps>
export type ScatterChartProps = SvelteProps<core.ScatterChartProps>
export type SlopeChartProps = SvelteProps<core.SlopeChartProps>
export type TableChartProps = SvelteProps<core.TableChartProps>
export type TreeChartProps = SvelteProps<core.TreeChartProps>

/** Sets language, words and colors of all charts inside. */
export const ChartProvider = ChartProviderView as Component<ChartProviderProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toSvelte(core.Chart)
export const AreaChart = /* @__PURE__ */ toSvelte(core.AreaChart)
export const BarChart = /* @__PURE__ */ toSvelte(core.BarChart)
export const BoxplotChart = /* @__PURE__ */ toSvelte(core.BoxplotChart)
export const DonutChart = /* @__PURE__ */ toSvelte(core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toSvelte(core.FunnelChart)
export const FunnelFlowChart = /* @__PURE__ */ toSvelte(core.FunnelFlowChart)
export const HeatmapChart = /* @__PURE__ */ toSvelte(core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toSvelte(core.HistogramChart)
export const KpiChart = /* @__PURE__ */ toSvelte(core.KpiChart)
export const LifecycleBarChart = /* @__PURE__ */ toSvelte(core.LifecycleBarChart)
export const LineChart = /* @__PURE__ */ toSvelte(core.LineChart)
export const MapChart = /* @__PURE__ */ toSvelte(core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toSvelte(core.MetricTreeChart)
export const NetworkChart = /* @__PURE__ */ toSvelte(core.NetworkChart)
export const PieChart = /* @__PURE__ */ toSvelte(core.PieChart)
export const ProportionBarChart = /* @__PURE__ */ toSvelte(core.ProportionBarChart)
export const RetentionCurveChart = /* @__PURE__ */ toSvelte(core.RetentionCurveChart)
export const RetentionHeatmapChart = /* @__PURE__ */ toSvelte(core.RetentionHeatmapChart)
export const SankeyChart = /* @__PURE__ */ toSvelte(core.SankeyChart)
export const ScatterChart = /* @__PURE__ */ toSvelte(core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toSvelte(core.SlopeChart)
export const TableChart = /* @__PURE__ */ toSvelte(core.TableChart)
export const TreeChart = /* @__PURE__ */ toSvelte(core.TreeChart)
