import type { ReactElement } from 'react'
import type { BarSpec } from '../schema/specs.ts'
import { BarMarks } from './bar-marks.tsx'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type BarChartProps = Omit<BarSpec, 'type'> & SeriesExtras

export function BarChart(props: BarChartProps): ReactElement {
  return <SeriesChart type="bar" Marks={BarMarks} props={props} />
}
