import type { ChartProps } from '@tamiar/charts/react'
import { Suspense } from 'react'
import { useChartModule } from '@/lib/chart-module'

type LiveChartProps = { spec: ChartProps } & Pick<ChartProps, 'loading' | 'theme' | 'mode'>

export function LiveChart({ spec, ...props }: LiveChartProps) {
  return (
    <Suspense>
      <LoadedChart {...spec} {...props} />
    </Suspense>
  )
}

function LoadedChart(props: ChartProps) {
  const { Chart } = useChartModule()
  return <Chart {...props} />
}
