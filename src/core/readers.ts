import type { ChartType } from '../schema/specs.ts'
import { type FrameOptions, type Props, type Read, readNumber, readSeries } from './read.ts'
import { readBins, readBoxes } from './read-distribution.ts'
import { readFlow, readMetricTree, readNetwork, readTree } from './read-graph.ts'
import { readMatrix } from './read-matrix.ts'
import { readTable } from './read-table.ts'
import { readRetention } from './read-retention.ts'
import { readPoints } from './read-points.ts'
import { readCountries, readFunnel, readParts } from './read-parts.ts'
import { readLifecycle } from './read-presets.ts'

/** What reads the props of each type. */
export const readers: Record<
  ChartType,
  (props: Props, loading?: boolean) => Read<{ frame: FrameOptions }>
> = {
  line: (...given) => readSeries('line', ...given),
  area: (...given) => readSeries('area', ...given),
  bar: (...given) => readSeries('bar', ...given),
  slope: (...given) => readSeries('slope', ...given),
  kpi: readNumber,
  'lifecycle-bar': readLifecycle,
  pie: readParts,
  donut: readParts,
  'proportion-bar': readParts,
  funnel: readFunnel,
  map: readCountries,
  scatter: readPoints,
  boxplot: readBoxes,
  histogram: readBins,
  heatmap: readMatrix,
  'retention-heatmap': readRetention,
  'retention-curve': readRetention,
  sankey: readFlow,
  'funnel-flow': readFlow,
  tree: readTree,
  'metric-tree': readMetricTree,
  network: readNetwork,
  table: readTable,
}
