import type { Swatch } from '../core/describe.ts'
import type { ChartText } from '../core/text.ts'
import { type Element, h } from './element.ts'
import { memo } from './memo.ts'
import { swatch as swatchOf } from './swatch.ts'

export type LegendItem = {
  name: string
  /** Shown in place of the name. */
  label?: string
  swatch: Swatch
  /** Explains a style, e.g. dashed, instead of naming a series. */
  passive?: boolean
}

const MAX_ITEMS = 8

type State = {
  /** The series that was chosen, until it is chosen again. */
  pinned: string | null
  isOpen: boolean
}

/** Emphasis on one series: while pointed at in the legend, or until chosen again. */
export function createLegend(refresh: () => void) {
  let hovered: string | null = null
  let state: State = { pinned: null, isOpen: false }
  const hover = (name: string | null) => {
    if (name === hovered) return
    hovered = name
    refresh()
  }
  const change = (changes: Partial<State>) => {
    state = { ...state, ...changes }
    refresh()
  }

  const seriesKey = ({ name, label = name, swatch }: LegendItem, isPinned: boolean): Element =>
    h(
      'li',
      null,
      h(
        'button',
        {
          type: 'button',
          class: 'tc-key',
          title: label,
          'aria-pressed': isPinned,
          onpointerenter: (event: PointerEvent) => event.pointerType === 'mouse' && hover(name),
          onpointerleave: () => hover(null),
          onclick: () => change({ pinned: isPinned ? null : name }),
        },
        swatchOf(swatch),
        h('span', null, label),
      ),
    )

  const moreKey = (label: string): Element =>
    h(
      'li',
      { key: 'more' },
      h(
        'button',
        { type: 'button', class: 'tc-key', onclick: () => change({ isOpen: true }) },
        h('span', null, label),
      ),
    )

  const list = memo((items: LegendItem[], text: ChartText, { pinned, isOpen }: State): Element => {
    const series = items.filter((item) => !item.passive)
    const shown = isOpen || series.length <= MAX_ITEMS + 1 ? series : series.slice(0, MAX_ITEMS)
    const hidden = series.length - shown.length
    return h(
      'ul',
      { class: 'tc-legend' },
      shown.map((item) => seriesKey(item, item.name === pinned)),
      hidden > 0 && moreKey(text.more(hidden)),
      items.map(
        ({ name, swatch, passive }) =>
          passive &&
          h('li', { key: 'passive', class: 'tc-key' }, swatchOf(swatch), h('span', null, name)),
      ),
    )
  })

  return {
    emphasis(items: LegendItem[]): string | null {
      const current = hovered ?? state.pinned
      return items.some(({ name, passive }) => !passive && name === current) ? current : null
    },
    render: (items: LegendItem[], text: ChartText): Element => list(items, text, state),
  }
}
