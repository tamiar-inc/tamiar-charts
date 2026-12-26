import type { ReactElement } from 'react'
import { AreaChart } from './charts/area-chart.tsx'
import { BarChart } from './charts/bar-chart.tsx'
import { LineChart } from './charts/line-chart.tsx'
import { NumberChart } from './charts/number-chart.tsx'
import type { SeriesExtras } from './charts/series-chart.tsx'
import { SlopeChart } from './charts/slope-chart.tsx'
import type { Issue } from './core/issue.ts'
import { type Props, readFrame } from './core/read.ts'
import { defaultText } from './core/text.ts'
import { Frame, type Problem } from './parts/frame.tsx'
import { errorMessage } from './parts/guard.tsx'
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
  const loading = extras.loading === true
  const unknown: Issue = {
    path: 'type',
    message: `type is ${JSON.stringify(type) ?? 'missing'}`,
    fix: `Use one of ${Object.keys(defaultText.types).join(', ')}.`,
  }
  let problem: Problem | null = null
  if (extras.error) problem = { message: errorMessage(extras.error, text) }
  else if (!loading || type != null) problem = { message: text.error, fixes: [unknown] }
  return (
    <Frame
      options={readFrame(extras as Props)}
      type={text.error}
      text={text}
      loading={loading}
      problem={problem}
      empty
      defaultHeight={320}
      table={null}
      actions={extras.actions}
      className={extras.className}
    >
      {null}
    </Frame>
  )
}
