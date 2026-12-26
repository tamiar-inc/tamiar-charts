import type { ReactElement } from 'react'
import type { LineSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type LineChartProps = Omit<LineSpec, 'type'> & SeriesExtras

export function LineChart(props: LineChartProps): ReactElement {
  return <SeriesChart type="line" marksOf={lineMarks} props={props} />
}
