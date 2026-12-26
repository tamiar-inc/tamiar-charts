import type { ReactElement } from 'react'
import type { LineSpec } from '../schema/specs.ts'
import { LineMarks } from './line-marks.tsx'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type LineChartProps = Omit<LineSpec, 'type'> & SeriesExtras

export function LineChart(props: LineChartProps): ReactElement {
  return <SeriesChart type="line" Marks={LineMarks} props={props} />
}
