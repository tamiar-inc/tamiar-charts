import type { ReactElement, ReactNode } from 'react'
import type { SeriesData } from '../core/series.ts'

/** The marks of one series; they step back while another series is emphasized. */
export function SeriesGroup({
  series,
  emphasis,
  children,
}: {
  series: SeriesData
  emphasis: string | null
  children: ReactNode
}): ReactElement {
  const dimmed = emphasis !== null && emphasis !== series.name
  return <g className={dimmed ? 'tc-series tc-dimmed' : 'tc-series'}>{children}</g>
}
