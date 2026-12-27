import type { ReactElement } from 'react'
import type { AreaSpec } from '../schema/specs.ts'
import { areaMarks } from './line-marks.ts'
import { PlottedChart } from './plotted-chart.tsx'
import { type SeriesExtras, seriesKind } from './series-kind.tsx'

export type AreaChartProps = Omit<AreaSpec, 'type'> & SeriesExtras

const area = /* @__PURE__ */ seriesKind('area', areaMarks)

export const AreaChart = (props: AreaChartProps): ReactElement => (
  <PlottedChart kind={area} props={props} />
)
