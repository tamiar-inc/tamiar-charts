import type { ChartType } from '../schema/specs.ts'
import { type FrameOptions, type Props, type Read, readNumber, readSeries } from './read.ts'
import { readBins, readBoxes } from './read-distribution.ts'
import { readFlow, readMetrics } from './read-graph.ts'
import { readMatrix } from './read-matrix.ts'
import { readTable } from './read-table.ts'
import { readRetention } from './read-retention.ts'
import { readPoints } from './read-points.ts'
import { readFunnel, readParts, readRegions } from './read-parts.ts'
import { readLifecycle, readStickiness } from './read-presets.ts'

/** What reads the props of each type. */
export const readers: Record<
  ChartType,
  (props: Props, loading?: boolean) => Read<{ frame: FrameOptions }>
> = {
  line: (...given) => readSeries('line', ...given),
  area: (...given) => readSeries('area', ...given),
  bar: (...given) => readSeries('bar', ...given),
  slope: (...given) => readSeries('slope', ...given),
  number: readNumber,
  lifecycle: readLifecycle,
  stickiness: readStickiness,
  pie: readParts,
  donut: readParts,
  proportion: readParts,
  funnel: readFunnel,
  map: readRegions,
  scatter: readPoints,
  box: readBoxes,
  histogram: readBins,
  heatmap: readMatrix,
  retention: readRetention,
  'retention-curve': readRetention,
  path: readFlow,
  journey: readFlow,
  tree: (...given) => readMetrics('tree', ...given),
  table: readTable,
  graph: (...given) => readMetrics('graph', ...given),
}
