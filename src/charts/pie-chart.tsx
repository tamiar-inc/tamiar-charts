import type { ReactElement } from 'react'
import type { PieSpec } from '../schema/specs.ts'
import type { PartExtras } from './parts-kind.tsx'
import { pieKind } from './pie-kind.tsx'
import { PlottedChart } from './plotted-chart.tsx'

export type PieChartProps = Omit<PieSpec, 'type'> & PartExtras

const pie = /* @__PURE__ */ pieKind('pie')

export const PieChart = (props: PieChartProps): ReactElement => (
  <PlottedChart kind={pie} props={props} />
)
