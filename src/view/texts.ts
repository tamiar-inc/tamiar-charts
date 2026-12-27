import type { AxesLayout } from '../core/axes.ts'
import type { DataLabelMark } from '../core/layout.ts'
import type { Shades } from '../core/shades.ts'
import type { Tick } from '../core/ticks.ts'
import { type Element, h } from './element.ts'

export type AxesProps = Pick<
  AxesLayout,
  'plot' | 'horizontal' | 'valueTicks' | 'topLabel' | 'bottomLabel'
> & { xTicks: Tick[] }

export function axes(
  { plot, horizontal, valueTicks, xTicks, topLabel, bottomLabel }: AxesProps,
  { width, height }: { width: number; height: number },
): Element {
  const bottom = plot.y + plot.height
  const [below, beside] = horizontal ? [valueTicks, xTicks] : [xTicks, valueTicks]
  return h(
    'g',
    { class: 'tc-axis' },
    below.map(({ center, label }) =>
      h('text', { x: center, y: bottom + 17, 'text-anchor': 'middle' }, label),
    ),
    beside.map(({ center, label }) =>
      h('text', { x: plot.x - 8, y: center + 4, 'text-anchor': 'end' }, label),
    ),
    topLabel && h('text', { x: 0, y: 12 }, topLabel),
    bottomLabel && h('text', { x: width / 2, y: height - 4, 'text-anchor': 'middle' }, bottomLabel),
  )
}

/** Text on the plot, readable over marks and lines. */
export function dataLabel({
  x,
  y,
  anchor = 'start',
  quiet,
  large,
  dimmed,
  label,
}: Omit<DataLabelMark, 'anchor' | 'series'> & {
  anchor?: DataLabelMark['anchor']
  dimmed?: boolean
}): Element {
  const names = ['tc-label', quiet && 'tc-quiet', large && 'tc-large', dimmed && 'tc-dimmed']
  return h('text', { class: names.filter(Boolean).join(' '), x, y, 'text-anchor': anchor }, label)
}

const SIZE = 12

/** The legend of values that are shown as shades. */
export const scaleKey = ({ steps, low, high }: Shades): Element =>
  h(
    'div',
    { class: 'tc-key tc-scale' },
    h('span', null, low),
    h(
      'svg',
      {
        class: 'tc-swatch',
        width: steps.length * SIZE,
        height: SIZE,
        role: 'img',
        'aria-label': '–',
      },
      steps.map(({ fill, opacity }, index) =>
        h('rect', { x: index * SIZE, width: SIZE - 1, height: SIZE, fill, opacity }),
      ),
    ),
    h('span', null, high),
  )

export type Change = { value: number; previous: number; text: string }

/** A change with its direction as an arrow. */
export function changeText({ value, previous, text }: Change): Element {
  const arrow =
    value > previous ? 'M0 6L4 0L8 6Z' : value < previous ? 'M0 0L4 6L8 0Z' : 'M0 2H8V4H0Z'
  return h(
    'span',
    { class: 'tc-delta' },
    h('svg', { width: 8, height: 6, 'aria-hidden': true }, h('path', { d: arrow })),
    text,
  )
}
