import type { ReactElement } from 'react'

/** Text on the plot, readable over marks and lines. */
export function DataLabel({
  x,
  y,
  anchor,
  children,
}: {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  children: string
}): ReactElement {
  return (
    <text className="tc-label" x={x} y={y} textAnchor={anchor}>
      {children}
    </text>
  )
}
