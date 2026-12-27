import type { Swatch } from '../core/describe.ts'
import { colors, lineStyles, symbolPath, TARGET_WIDTH } from '../core/marks.ts'
import { type Element, h } from './element.ts'

/** The key of a series, the same in legend and tooltip. */
export function swatch({ kind, color, slot }: Swatch): Element {
  const line = kind in lineStyles ? lineStyles[kind as keyof typeof lineStyles] : null
  const square = (side: number) => ({
    x: -side / 2,
    y: -side / 2,
    width: side,
    height: side,
    rx: 2,
  })
  return h(
    'svg',
    { class: 'tc-swatch', width: 14, height: 12, viewBox: '-7 -6 14 12', 'aria-hidden': true },
    line &&
      h('path', {
        d: 'M-7 0H7',
        stroke: color,
        'stroke-width': line.lineWidth,
        'stroke-linecap': 'round',
        'stroke-dasharray': line.dash?.join(' '),
        opacity: line.opacity,
      }),
    (kind === 'line' || kind === 'point') &&
      h('path', { d: symbolPath(slot), fill: color, transform: 'scale(0.85)' }),
    kind === 'fill' && h('rect', { ...square(10), fill: color }),
    kind === 'empty' && h('rect', { ...square(9), fill: 'none', stroke: color }),
    kind === 'target' &&
      h('path', { d: 'M-6 0H6', stroke: colors.text, 'stroke-width': TARGET_WIDTH }),
  )
}
