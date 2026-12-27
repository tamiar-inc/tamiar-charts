import type { ChartProps } from '@tamiar/charts/react'
import { lazy, Suspense } from 'react'

// All chart types; only pages with a chart load them.
const Chart = lazy(() =>
  import('@tamiar/charts/react').then((module) => ({ default: module.Chart })),
)

export function LiveChart({ spec, ...props }: { spec: ChartProps; loading?: boolean }) {
  return (
    <Suspense>
      <Chart {...spec} {...props} />
    </Suspense>
  )
}
