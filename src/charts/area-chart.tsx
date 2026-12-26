import type { ReactElement } from 'react'
import type { AreaSpec } from '../schema/specs.ts'
import { areaMarks } from './line-marks.ts'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type AreaChartProps = Omit<AreaSpec, 'type'> & SeriesExtras

export function AreaChart(props: AreaChartProps): ReactElement {
  return <SeriesChart type="area" marksOf={areaMarks} props={props} />
}
