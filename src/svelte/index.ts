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
export type BoxChartProps = SvelteProps<core.BoxChartProps>
export type DonutChartProps = SvelteProps<core.DonutChartProps>
export type FunnelChartProps = SvelteProps<core.FunnelChartProps>
export type GraphChartProps = SvelteProps<core.GraphChartProps>
export type HeatmapChartProps = SvelteProps<core.HeatmapChartProps>
export type HistogramChartProps = SvelteProps<core.HistogramChartProps>
export type JourneyChartProps = SvelteProps<core.JourneyChartProps>
export type LifecycleChartProps = SvelteProps<core.LifecycleChartProps>
export type LineChartProps = SvelteProps<core.LineChartProps>
export type MapChartProps = SvelteProps<core.MapChartProps>
export type MetricTreeChartProps = SvelteProps<core.MetricTreeChartProps>
export type NumberChartProps = SvelteProps<core.NumberChartProps>
export type PathChartProps = SvelteProps<core.PathChartProps>
export type PieChartProps = SvelteProps<core.PieChartProps>
export type ProportionChartProps = SvelteProps<core.ProportionChartProps>
export type RetentionChartProps = SvelteProps<core.RetentionChartProps>
export type RetentionCurveChartProps = SvelteProps<core.RetentionCurveChartProps>
export type ScatterChartProps = SvelteProps<core.ScatterChartProps>
export type SlopeChartProps = SvelteProps<core.SlopeChartProps>
export type StickinessChartProps = SvelteProps<core.StickinessChartProps>
export type TableChartProps = SvelteProps<core.TableChartProps>
export type TreeChartProps = SvelteProps<core.TreeChartProps>

/** Sets language, words and colors of all charts inside. */
export const ChartProvider = ChartProviderView as Component<ChartProviderProps>

/** Draws any spec; each type is also a component of its own with the same props. */
export const Chart = /* @__PURE__ */ toSvelte(core.Chart)
export const AreaChart = /* @__PURE__ */ toSvelte(core.AreaChart)
export const BarChart = /* @__PURE__ */ toSvelte(core.BarChart)
export const BoxChart = /* @__PURE__ */ toSvelte(core.BoxChart)
export const DonutChart = /* @__PURE__ */ toSvelte(core.DonutChart)
export const FunnelChart = /* @__PURE__ */ toSvelte(core.FunnelChart)
export const GraphChart = /* @__PURE__ */ toSvelte(core.GraphChart)
export const HeatmapChart = /* @__PURE__ */ toSvelte(core.HeatmapChart)
export const HistogramChart = /* @__PURE__ */ toSvelte(core.HistogramChart)
export const JourneyChart = /* @__PURE__ */ toSvelte(core.JourneyChart)
export const LifecycleChart = /* @__PURE__ */ toSvelte(core.LifecycleChart)
export const LineChart = /* @__PURE__ */ toSvelte(core.LineChart)
export const MapChart = /* @__PURE__ */ toSvelte(core.MapChart)
export const MetricTreeChart = /* @__PURE__ */ toSvelte(core.MetricTreeChart)
export const NumberChart = /* @__PURE__ */ toSvelte(core.NumberChart)
export const PathChart = /* @__PURE__ */ toSvelte(core.PathChart)
export const PieChart = /* @__PURE__ */ toSvelte(core.PieChart)
export const ProportionChart = /* @__PURE__ */ toSvelte(core.ProportionChart)
export const RetentionChart = /* @__PURE__ */ toSvelte(core.RetentionChart)
export const RetentionCurveChart = /* @__PURE__ */ toSvelte(core.RetentionCurveChart)
export const ScatterChart = /* @__PURE__ */ toSvelte(core.ScatterChart)
export const SlopeChart = /* @__PURE__ */ toSvelte(core.SlopeChart)
export const StickinessChart = /* @__PURE__ */ toSvelte(core.StickinessChart)
export const TableChart = /* @__PURE__ */ toSvelte(core.TableChart)
export const TreeChart = /* @__PURE__ */ toSvelte(core.TreeChart)
