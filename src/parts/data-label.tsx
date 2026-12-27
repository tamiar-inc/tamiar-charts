import type { ReactElement } from 'react'
import type { DataLabelMark } from '../core/layout.ts'

/** Text on the plot, readable over marks and lines. */
export function DataLabel({
  x,
  y,
  anchor = 'start',
  quiet = false,
  large = false,
  dimmed = false,
  label,
}: Omit<DataLabelMark, 'anchor' | 'series'> & {
  anchor?: DataLabelMark['anchor']
  dimmed?: boolean
}): ReactElement {
  const names = ['tc-label', quiet && 'tc-quiet', large && 'tc-large', dimmed && 'tc-dimmed']
  return (
    <text className={names.filter(Boolean).join(' ')} x={x} y={y} textAnchor={anchor}>
      {label}
    </text>
  )
}
