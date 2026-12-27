import { distanceTo, moveMark } from '../core/geometry.ts'
import type { DataLabelMark, Rect } from '../core/layout.ts'
import { colors, type Mark } from '../core/marks.ts'
import type { ProportionBarSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { type PartExtras, partsKind } from './parts-kind.ts'
import { plotted } from './plotted-chart.ts'

export type ProportionBarChartProps = Omit<ProportionBarSpec, 'type'> & PartExtras

const BAR = 28

/** One bar, divided into the parts. */
export const proportionBar = /* @__PURE__ */ partsKind({
  type: 'proportion-bar',
  height: 120,
  hasLegend: ({ parts, options }) => parts.length > 1 || !options.frame.title,
  layout({ data }, { width, height }, measure, { text }) {
    const { parts, whole } = data
    const y = Math.max(0, (height - BAR - 20) / 2)
    let start = 0
    const boxes = parts.map(({ value }): Rect => {
      const size = whole ? (value / whole) * width : 0
      start += size
      return { x: start - size, y, width: size, height: BAR }
    })
    const last = boxes.length - 1
    const marks = parts.map(({ color, label }, index): Mark => {
      const box = boxes[index]!
      // A hairline between neighbors, where there is something to spare.
      const gap = index < last && box.width > 3 ? 1 : 0
      const [left, right] = [index === 0 ? 2 : 0, index === last ? 2 : 0]
      const radii = [left, right, right, left]
      return { kind: 'box', ...box, width: box.width - gap, radii, fill: color, series: label }
    })
    const labels = parts.flatMap(({ share, label }, index): DataLabelMark[] => {
      const { x, width } = boxes[index]!
      if (!share || measure(share) + 6 > width) return []
      const place = { x: x + width / 2, y: y + BAR + 14, anchor: 'middle' as const }
      return [{ ...place, label: share, quiet: true, series: label }]
    })
    return {
      width,
      height,
      marks: whole
        ? marks
        : [{ kind: 'box', x: 0, y, width, height: BAR, stroke: colors.axis } satisfies Mark],
      labels,
      notes: whole ? [] : [text.allZero],
      find(x, at) {
        if (!whole || distanceTo({ x: 0, y, width, height: BAR }, x, at) > 24) return null
        const index = boxes.findIndex((box) => x < box.x + box.width)
        return { index: index < 0 ? last : index, series: 0 }
      },
      move: (active, key) => moveMark([parts.length], active, key),
      anchor: ({ index }) => {
        const { x, width } = boxes[index]!
        return { x: x + width / 2, y: y + BAR / 2 }
      },
      highlight: ({ index }) => [{ kind: 'rect', class: 'tc-outline', ...boxes[index]! }],
    }
  },
})

export const ProportionBarChart: ChartComponent<ProportionBarChartProps> =
  /* @__PURE__ */ plotted(proportionBar)
