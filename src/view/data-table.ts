import type { TableData } from '../core/describe.ts'
import { type Element, h } from './element.ts'

/** The data of a chart as text; the first column names the row. */
export function dataTable(
  { columns, rows, texts = [] }: TableData,
  label: string,
  /** As high as its rows, up to a limit, instead of filling its place. */
  fits = false,
): Element {
  const align = (index: number) => (index > 0 && texts[index] ? 'tc-text' : undefined)
  const head = columns.map((name, index) => h('th', { scope: 'col', class: align(index) }, name))
  const body = rows.map(([name, ...cells]) =>
    h(
      'tr',
      null,
      h('th', { scope: 'row', title: name }, name),
      cells.map((cell, column) => {
        const className = align(column + 1)
        return h('td', { class: className, title: className && cell }, cell)
      }),
    ),
  )
  return h(
    'div',
    {
      key: 'table',
      class: fits ? 'tc-table tc-table-fits' : 'tc-table',
      role: 'region',
      'aria-label': label,
      // Scrolls by keyboard too.
      tabindex: 0,
    },
    h('table', null, h('thead', null, h('tr', null, head)), h('tbody', null, body)),
  )
}

/** In place of a plot that is not measured yet: what a page from a server says without scripts. */
export const plotFallback = (
  label: string,
  table: () => TableData,
  isLive: boolean,
  summary?: string,
): (Element | false | undefined | '')[] => [
  summary && h('p', { class: 'tc-hidden' }, summary),
  !isLive && h('noscript', null, dataTable(table(), label)),
]
