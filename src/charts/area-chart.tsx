import type { ReactElement } from 'react'
import type { AreaSpec } from '../schema/specs.ts'
import { AreaMarks } from './line-marks.tsx'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type AreaChartProps = Omit<AreaSpec, 'type'> & SeriesExtras

export function AreaChart(props: AreaChartProps): ReactElement {
  return <SeriesChart type="area" Marks={AreaMarks} props={props} />
}
