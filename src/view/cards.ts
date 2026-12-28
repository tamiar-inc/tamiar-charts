import type { Rect } from '../core/layout.ts'
import type { Status } from '../core/read-graph.ts'
import { type Element, h } from './element.ts'
import { type Change, changeText } from './texts.ts'

export type Card = Rect & {
  label: string
  sublabel?: string | undefined
  /** Before the label, e.g. the number of a step. */
  badge?: string
  /** The number it is about. */
  value?: string
  /** After the value. */
  note?: string
  change?: Change
  status?: Status | undefined
  /** Stands back behind the others. */
  quiet?: boolean
}

/** Height of a sublabel in pixels, as in styles.css. */
export const SUBLABEL = 14

/** Told apart by shape too. */
const icons: Record<Status, string> = {
  good: 'M8 1.5A6.5 6.5 0 1 1 7.99 1.5ZM5 8.2L7.2 10.4L11 6',
  warning: 'M8 2L14.5 13.5H1.5ZM8 6.5V9.5M8 11.3V11.8',
  bad: 'M8 1.5A6.5 6.5 0 1 1 7.99 1.5ZM5.7 5.7L10.3 10.3M10.3 5.7L5.7 10.3',
}

export const statusIcon = (status: Status): Element =>
  h(
    'svg',
    { class: `tc-${status}`, width: 14, height: 14, viewBox: '0 0 16 16' },
    h('path', { d: icons[status] }),
  )

/** The nodes of a graph, as elements over the links on the canvas. */
export const drawCards = (cards: Card[]): Element =>
  h(
    'div',
    { class: 'tc-cards', 'aria-hidden': true },
    cards.map(
      ({ x, y, width, height, label, sublabel, badge, value, note, change, status, quiet }) =>
        h(
          'div',
          {
            class: quiet ? 'tc-card tc-card-quiet' : 'tc-card',
            style: { left: x, top: y, width, height },
          },
          h(
            'div',
            { class: 'tc-card-label' },
            badge && h('b', null, badge),
            h('span', null, label),
            status && statusIcon(status),
          ),
          sublabel && h('small', null, sublabel),
          value !== undefined &&
            h(
              'div',
              { class: 'tc-card-value' },
              h('strong', null, value),
              change && changeText(change),
              note && h('span', { class: 'tc-muted' }, note),
            ),
        ),
    ),
  )
