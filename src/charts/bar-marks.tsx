import type { ReactElement } from 'react'
import { barWidth, markBox } from '../core/geometry.ts'
import type { Rect } from '../core/layout.ts'
import { SeriesGroup } from '../parts/series-group.tsx'
import type { MarksProps } from './line-marks.tsx'

const RADIUS = 2

export function BarMarks({ model, layout, emphasis }: MarksProps): ReactElement {
  const { series, options, firstIncomplete } = model
  const { horizontal, slot } = layout
  const width = barWidth(model, slot)
  // A hairline between neighbors, as long as the bars are wide enough to spare it.
  const gap = width >= 4 && (options.stacked || series.length > 1) ? 1 : 0
  const outermost = (index: number, negative: boolean) =>
    series.findLastIndex(({ values }) => {
      const value = values[index] ?? null
      return value !== null && value !== 0 && value < 0 === negative
    })

  return (
    <>
      {series.map((item, order) => (
        <SeriesGroup key={item.name} series={item} emphasis={emphasis}>
          {item.values.map((value, index) => {
            const box = markBox(model, layout, order, index)
            if (!box || value === null) return null
            const negative = value < 0
            const rounded = !options.stacked || outermost(index, negative) === order
            return (
              <path
                key={index}
                className={index < firstIncomplete ? 'tc-bar' : 'tc-bar tc-partial'}
                d={bar(
                  box,
                  horizontal,
                  negative,
                  rounded && width >= 6 ? RADIUS : 0,
                  gap,
                  options.stacked,
                )}
                fill={item.color}
                stroke={item.color}
              />
            )
          })}
          {item.previous?.map((value, index) => {
            const box = markBox(model, layout, order, index)
            const middle = layout.at[index]
            if (value === null || middle === undefined) return null
            const start =
              (box && (horizontal ? box.y : box.x)) ??
              middle - (width * series.length) / 2 + order * width
            const at = layout.value(value)
            return (
              <path
                key={`previous ${index}`}
                className="tc-target"
                d={horizontal ? `M${at} ${start}v${width}` : `M${start} ${at}h${width}`}
              />
            )
          })}
        </SeriesGroup>
      ))}
    </>
  )
}

/** A bar whose outer end is rounded. The gap comes off its sides, or in a stack off its base. */
function bar(
  { x, y, width, height }: Rect,
  horizontal: boolean,
  negative: boolean,
  radius: number,
  gap: number,
  stacked: boolean,
): string {
  // Drawn as if upwards from (0, 0): `long` is along the value axis.
  const wide = (horizontal ? height : width) - (stacked ? 0 : gap)
  const long = horizontal ? width : height
  const base = stacked && long > 3 ? gap : 0
  const r = Math.min(radius, wide / 2, long)
  const direction = negative ? -1 : 1
  const at = (across: number, along: number): string => {
    if (horizontal) {
      const from = negative ? x + width : x
      return `${from + along * direction} ${y + (stacked ? 0 : gap / 2) + across}`
    }
    const from = negative ? y : y + height
    return `${x + (stacked ? 0 : gap / 2) + across} ${from - along * direction}`
  }
  return [
    `M${at(0, base)}`,
    `L${at(0, long - r)}Q${at(0, long)} ${at(r, long)}`,
    `L${at(wide - r, long)}Q${at(wide, long)} ${at(wide, long - r)}`,
    `L${at(wide, base)}Z`,
  ].join('')
}
