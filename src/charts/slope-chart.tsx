import type { ReactElement } from 'react'
import type { SlopeSpec } from '../schema/specs.ts'
import { lineMarks } from './line-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { type SeriesExtras, seriesKind } from './series-kind.tsx'

export type SlopeChartProps = Omit<SlopeSpec, 'type'> & SeriesExtras

const slope = /* @__PURE__ */ seriesKind('slope', lineMarks)

export const SlopeChart = (props: SlopeChartProps): ReactElement => (
  <PlottedChart kind={slope} props={props} />
)
