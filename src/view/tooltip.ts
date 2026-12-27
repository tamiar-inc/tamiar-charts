import type { TooltipContent } from '../core/describe.ts'
import { type Element, h } from './element.ts'
import { createEffect } from './memo.ts'
import { swatch } from './swatch.ts'

const OFFSET = 14
const EDGE = 8

export type Point = { x: number; y: number }

/** Floats beside a point of its plot, above everything else and inside the window. */
export function createTooltip() {
  let node: HTMLElement | null = null
  const placing = createEffect()
  return {
    render(content: TooltipContent): Element {
      const hasSwatches = content.rows.some((row) => row.swatch)
      const rows = content.rows.map((row) =>
        h(
          'tr',
          { 'data-active': row.active ? 'true' : undefined },
          hasSwatches && h('td', { key: 'swatch' }, row.swatch && swatch(row.swatch)),
          h('th', { scope: 'row' }, row.name),
          h('td', { class: 'tc-value' }, row.value),
          row.change && h('td', { class: 'tc-value tc-muted' }, row.change),
        ),
      )
      return h(
        'div',
        {
          key: 'tooltip',
          class: 'tc-tooltip',
          popover: 'manual',
          'aria-hidden': true,
          ref(next: HTMLElement | null) {
            node = next
            placing.stop()
          },
        },
        h(
          'div',
          { key: 'title', class: 'tc-tooltip-title' },
          content.title,
          content.note && h('span', { class: 'tc-muted' }, ` · ${content.note}`),
        ),
        h('table', null, h('tbody', null, rows)),
        content.more && h('div', { class: 'tc-muted' }, content.more),
      )
    },

    settle(content: TooltipContent, { x, y }: Point): void {
      const tooltip = node
      if (tooltip) placing.run([content, x, y], () => keepPlaced(tooltip, { x, y }))
    },

    destroy: placing.stop,
  }
}

function keepPlaced(node: HTMLElement, { x, y }: Point): () => void {
  // The top layer escapes any overflow or stacking of the page.
  if (node.isConnected && node.showPopover && !node.matches(':popover-open')) node.showPopover()
  const plot = node.parentElement!
  const place = () => {
    const from = plot.getBoundingClientRect()
    const { width, height } = node.getBoundingClientRect()
    const page = document.documentElement
    const right = from.left + x + OFFSET
    const fits = right + width + EDGE <= page.clientWidth
    const left = fits ? right : from.left + x - OFFSET - width
    const top = from.top + y - height / 2
    node.style.left = `${Math.max(EDGE, left)}px`
    node.style.top = `${Math.max(EDGE, Math.min(top, page.clientHeight - height - EDGE))}px`
  }
  place()
  window.addEventListener('scroll', place, { capture: true, passive: true })
  window.addEventListener('resize', place)
  return () => {
    window.removeEventListener('scroll', place, { capture: true })
    window.removeEventListener('resize', place)
  }
}
