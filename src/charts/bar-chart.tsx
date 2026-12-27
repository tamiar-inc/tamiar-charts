import type { ReactElement } from 'react'
import type { BarSpec } from '../schema/specs.ts'
import { barMarks } from './bar-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { type SeriesExtras, seriesKind } from './series-kind.tsx'

export type BarChartProps = Omit<BarSpec, 'type'> & SeriesExtras

const bar = /* @__PURE__ */ seriesKind('bar', barMarks)

export const BarChart = (props: BarChartProps): ReactElement => (
  <PlottedChart kind={bar} props={props} />
)
