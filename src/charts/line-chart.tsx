import type { ReactElement } from 'react'
import type { LineSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { type SeriesExtras, seriesKind } from './series-kind.tsx'

export type LineChartProps = Omit<LineSpec, 'type'> & SeriesExtras

const line = /* @__PURE__ */ seriesKind('line', lineMarks)

export const LineChart = (props: LineChartProps): ReactElement => (
  <PlottedChart kind={line} props={props} />
)
