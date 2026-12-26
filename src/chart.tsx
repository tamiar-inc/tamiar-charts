import type { ReactElement } from 'react'
import { AreaChart } from './charts/area-chart.tsx'
import { BarChart } from './charts/bar-chart.tsx'
import { LineChart } from './charts/line-chart.tsx'
import { NumberChart } from './charts/number-chart.tsx'
import type { SeriesExtras } from './charts/series-chart.tsx'
import { SlopeChart } from './charts/slope-chart.tsx'
import { defaultText } from './core/text.ts'
import { Frame } from './parts/frame.tsx'
import { useChartConfig } from './parts/provider.tsx'
import type { ChartSpec } from './schema/specs.ts'

export type ChartProps = ChartSpec & SeriesExtras

/** Draws any spec; each type is also a component of its own with the same props. */
export function Chart(props: ChartProps): ReactElement {
  const { type } = props
  switch (type) {
    case 'line':
      return <LineChart {...props} />
    case 'area':
      return <AreaChart {...props} />
    case 'bar':
      return <BarChart {...props} />
    case 'slope':
      return <SlopeChart {...props} />
    case 'number':
      return <NumberChart {...props} />
    default:
      return <UnknownChart type={type} extras={props} />
  }
}

function UnknownChart({ type, extras }: { type: unknown; extras: SeriesExtras }): ReactElement {
  const { text } = useChartConfig()
  const types = Object.keys(defaultText.types).join(', ')
  return (
    <Frame
      options={{}}
      type={text.error}
      text={text}
      loading={extras.loading === true}
      problem={
        extras.loading
          ? null
          : {
              message: text.error,
              fixes: [
                {
                  path: 'type',
                  message: `type is ${JSON.stringify(type) ?? 'missing'}`,
                  fix: `Use one of ${types}.`,
                },
              ],
            }
      }
      empty
      defaultHeight={320}
      table={null}
      className={extras.className}
    >
      {null}
    </Frame>
  )
}
