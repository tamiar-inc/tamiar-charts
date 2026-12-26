import type { ReactElement } from 'react'
import type { SlopeSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'
import { SeriesChart, type SeriesExtras } from './series-chart.tsx'

export type SlopeChartProps = Omit<SlopeSpec, 'type'> & SeriesExtras

export function SlopeChart(props: SlopeChartProps): ReactElement {
  return <SeriesChart type="slope" marksOf={lineMarks} props={props} />
}
