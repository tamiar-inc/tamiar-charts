import type { ReactElement } from 'react'
import type { SeriesLayout } from '../core/layout.ts'
import { DataLabel } from './data-label.tsx'

/** Lines across the plot at each value tick. */
export function Grid({ layout }: { layout: SeriesLayout }): ReactElement {
  const { plot, horizontal, scale, valueTicks, value } = layout
  const line = (at: number) =>
    horizontal
      ? `M${at} ${plot.y}V${plot.y + plot.height}`
      : `M${plot.x} ${at}H${plot.x + plot.width}`
  if (!scale) {
    const rows = [0, 1, 2, 3, 4].map((row) => plot.y + (plot.height * row) / 4)
    return (
      <path className="tc-grid" d={rows.map((y) => `M${plot.x} ${y}h${plot.width}`).join('')} />
    )
  }
  const base = scale.truncated ? scale.domain[0] : 0
  return (
    <>
      <path className="tc-grid" d={valueTicks.map(({ at }) => line(at)).join('')} />
      {scale.truncated ? (
        <path className="tc-baseline" d={zigzag(plot.x, value(base), plot.width)} />
      ) : (
        <path className="tc-baseline" d={line(value(base))} />
      )}
    </>
  )
}

/** A torn edge: the axis goes on below, down to zero. */
function zigzag(x: number, y: number, width: number): string {
  const teeth = Math.max(1, Math.round(width / 10))
  const step = width / teeth / 2
  return `M${x} ${y}${`l${step} -4l${step} 4`.repeat(teeth)}`
}

export function Axes({ layout }: { layout: SeriesLayout }): ReactElement {
  const { plot, horizontal, valueTicks, xTicks, topLabel, bottomLabel, height, width } = layout
  const bottom = plot.y + plot.height
  const [below, beside] = horizontal ? [valueTicks, xTicks] : [xTicks, valueTicks]
  return (
    <g className="tc-axis">
      {!horizontal && (
        <path className="tc-tick" d={xTicks.map(({ at }) => `M${at} ${bottom}v4`).join('')} />
      )}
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

export function ReferenceLines({ layout }: { layout: SeriesLayout }): ReactElement {
  const { plot, references } = layout
  return (
    <g className="tc-reference">
      {references.map(({ upright, at, label, text }, index) => (
        <g key={index}>
          <path
            d={upright ? `M${at} ${plot.y}v${plot.height}` : `M${plot.x} ${at}h${plot.width}`}
          />
          {text && (
            <DataLabel x={text.x} y={text.y} anchor="end">
              {label}
            </DataLabel>
          )}
        </g>
      ))}
    </g>
  )
}
