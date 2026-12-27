import type { ReactElement } from 'react'
import type { DonutSpec } from '../schema/specs.ts'
import type { PartExtras } from './parts-kind.tsx'
import { pieKind } from './pie-kind.tsx'
import { PlottedChart } from './plotted-chart.tsx'

export type DonutChartProps = Omit<DonutSpec, 'type'> & PartExtras

const donut = /* @__PURE__ */ pieKind('donut')

export const DonutChart = (props: DonutChartProps): ReactElement => (
  <PlottedChart kind={donut} props={props} />
)
