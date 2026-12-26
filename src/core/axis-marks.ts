import type { SeriesLayout } from './layout.ts'
import { colors, type Mark } from './marks.ts'

/** A straight line, one pixel thick, that starts at (x, y). */
const rule = (x: number, y: number, length: number, upright: boolean, fill: string): Mark => ({
  kind: 'box',
  ...(upright
    ? { x: x - 0.5, y, width: 1, height: length }
    : { x, y: y - 0.5, width: length, height: 1 }),
  sharp: true,
  fill,
})

/** Lines across the plot at each value tick, and the line that bars and areas start from. */
export function gridMarks({
  plot,
  horizontal,
  scale,
  tear,
  valueTicks,
  value,
}: SeriesLayout): Mark[] {
  const across = (at: number, color: string) =>
    horizontal
      ? rule(at, plot.y, plot.height, true, color)
      : rule(plot.x, at, plot.width, false, color)
  if (!scale) {
    return [0, 1, 2, 3, 4].map((row) =>
      rule(plot.x, plot.y + (plot.height * row) / 4, plot.width, false, colors.rule),
    )
  }
  return [
    ...valueTicks.map(({ at }) => across(at, colors.rule)),
    tear ? tornLine(plot.x, tear.at, plot.width) : across(value(0), colors.axis),
  ]
}

/** The axis goes on beyond a torn edge, to zero. */
function tornLine(x: number, y: number, width: number): Mark {
  const teeth = Math.max(1, Math.round(width / 10))
  const corners = Array.from({ length: 2 * teeth + 1 }, (_, index) => index)
  return {
    kind: 'line',
    x: corners.map((corner) => x + (corner * width) / (2 * teeth)),
    y: corners.map((corner) => (corner % 2 === 0 ? y : y - 4)),
    stroke: colors.axis,
  }
}

/** What lies over the marks of the series: ticks along x and reference lines. */
export function axisMarks({ plot, horizontal, xTicks, references }: SeriesLayout): Mark[] {
  const ticks = horizontal
    ? []
    : xTicks.map(({ at }) => rule(at, plot.y + plot.height, 4, true, colors.rule))
  return [
    ...ticks,
    ...references.map(({ upright, at }) =>
      upright
        ? rule(at, plot.y, plot.height, true, colors.text)
        : rule(plot.x, at, plot.width, false, colors.text),
    ),
  ]
}
