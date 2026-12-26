import type { ReactElement } from 'react'
import type { SlopeSpec } from '../schema/specs.ts'
import { LineMarks } from './line-marks.tsx'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type SlopeChartProps = Omit<SlopeSpec, 'type'> & SeriesExtras

export function SlopeChart(props: SlopeChartProps): ReactElement {
  return <SeriesChart type="slope" Marks={LineMarks} props={props} />
}
