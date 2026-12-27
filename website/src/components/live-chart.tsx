import type { ChartProps } from '@tamiar/charts/react'
import { Suspense, useId, useState } from 'react'
import { isChartLoaded, useChartModule } from '@/lib/chart-module'

type LiveChartProps = { spec: ChartProps } & Pick<ChartProps, 'loading' | 'theme' | 'mode'>

export function LiveChart({ spec, ...props }: LiveChartProps) {
  const [comesLater] = useState(() => !import.meta.env.SSR && !isChartLoaded())
  return (
    <>
      <Suspense>
        <LoadedChart {...spec} {...props} />
      </Suspense>
      {comesLater && <IdOfChart />}
    </>
  )
}

function LoadedChart(props: ChartProps) {
  const { Chart } = useChartModule()
  return <Chart {...props} />
}

/**
 * Takes the ID that the chart took on the server. Redact numbers them in the order of rendering, so
 * without it those after the chart would be others, and Redact would render the whole page anew.
 */
function IdOfChart() {
  useId()
  return null
}
