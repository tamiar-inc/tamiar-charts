import type { ReactElement } from 'react'
import type { AxesLayout } from '../core/axes.ts'
import type { Tick } from '../core/ticks.ts'

export type AxesProps = Pick<
  AxesLayout,
  'plot' | 'horizontal' | 'valueTicks' | 'topLabel' | 'bottomLabel'
> & { xTicks: Tick[] }

export function Axes({
  plot,
  horizontal,
  valueTicks,
  xTicks,
  topLabel,
  bottomLabel,
  height,
  width,
}: AxesProps & { width: number; height: number }): ReactElement {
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
