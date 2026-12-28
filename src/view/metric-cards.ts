import { type Card, statusIcon, SUBLABEL } from './cards.ts'
import { type Element, h } from './element.ts'
import { changeText } from './texts.ts'

/** Pixels of what a card can have, as in styles.css. */
export const LINES = { label: 16, sublabel: SUBLABEL, value: 34, change: 16 }

/** Metrics of which the number is what one sees first. */
export const drawMetricCards = (cards: Card[]): Element =>
  h(
    'div',
    { class: 'tc-cards', 'aria-hidden': true },
    cards.map(({ x, y, width, height, label, sublabel, value, change, status, quiet }) =>
      h(
        'div',
        {
          class: quiet ? 'tc-card tc-metric tc-card-quiet' : 'tc-card tc-metric',
          style: { left: x, top: y, width, height },
        },
        h(
          'div',
          null,
          h('div', { class: 'tc-metric-label' }, h('b', null, label), status && statusIcon(status)),
          sublabel && h('small', null, sublabel),
          value !== undefined && h('strong', null, value),
          change && changeText(change),
        ),
      ),
    ),
  )
