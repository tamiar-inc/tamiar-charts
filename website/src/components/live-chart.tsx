import type { ChartProps } from '@tamiar/charts/react'
import { lazy, Suspense } from 'react'

// All chart types; only pages with a chart load them.
const Chart = lazy(() =>
  import('@tamiar/charts/react').then((module) => ({ default: module.Chart })),
)

type LiveChartProps = { spec: ChartProps } & Pick<ChartProps, 'loading' | 'theme' | 'mode'>

export function LiveChart({ spec, ...props }: LiveChartProps) {
  return (
    <Suspense>
      <Chart {...spec} {...props} />
    </Suspense>
  )
}
