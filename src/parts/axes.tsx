import type { ReactElement } from 'react'
import type { SeriesLayout } from '../core/layout.ts'
import { DataLabel } from './data-label.tsx'

export function Axes({ layout }: { layout: SeriesLayout }): ReactElement {
  const { plot, horizontal, valueTicks, xTicks, topLabel, bottomLabel, height, width } = layout
  const bottom = plot.y + plot.height
  const [below, beside] = horizontal ? [valueTicks, xTicks] : [xTicks, valueTicks]
  return (
    <g className="tc-axis">
      {below.map(({ center, label }, index) => (
        <text key={index} x={center} y={bottom + 17} textAnchor="middle">
          {label}
        </text>
      ))}
      {beside.map(({ center, label }, index) => (
        <text key={index} x={plot.x - 8} y={center + 4} textAnchor="end">
          {label}
        </text>
      ))}
      {topLabel && (
        <text x={0} y={12}>
          {topLabel}
        </text>
      )}
      {bottomLabel && (
        <text x={width / 2} y={height - 4} textAnchor="middle">
          {bottomLabel}
        </text>
      )}
    </g>
  )
}

export function ReferenceLabels({ layout }: { layout: SeriesLayout }): ReactElement {
  return (
    <>
      {layout.references.map(
        ({ label, text }, index) =>
          text && (
            <DataLabel key={index} x={text.x} y={text.y} anchor="end">
              {label}
            </DataLabel>
          ),
      )}
    </>
  )
}
