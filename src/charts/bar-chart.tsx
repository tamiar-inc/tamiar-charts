import type { ReactElement } from 'react'
import type { BarSpec } from '../schema/specs.ts'
import { barMarks } from './bar-marks.ts'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type BarChartProps = Omit<BarSpec, 'type'> & SeriesExtras

export function BarChart(props: BarChartProps): ReactElement {
  return <SeriesChart type="bar" marksOf={barMarks} props={props} />
}
