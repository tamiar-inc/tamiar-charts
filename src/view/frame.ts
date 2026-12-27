import type { TableData } from '../core/describe.ts'
import type { HostProps } from '../core/host-props.ts'
import type { Issue } from '../core/issue.ts'
import { type FrameOptions, type Props, readFrame } from '../core/read.ts'
import type { ChartText } from '../core/text.ts'
import type { Host } from './chart.ts'
import { dataTable } from './data-table.ts'
import { type Child, type Element, h } from './element.ts'
import { memo } from './memo.ts'
import { KEEPS_SIZE } from './size.ts'

export type Problem = { message: string; fixes?: Issue[] }

export type FrameProps = {
  options: FrameOptions
  /** Kind of chart, the name of a chart without a title. */
  type: string
  text: ChartText
  loading: boolean
  problem: Problem | null
  /** Nothing to draw yet or at all. */
  empty: boolean
  /** Total height unless the spec has one; without it the content decides. */
  defaultHeight?: number | undefined
  /** Shown while loading instead of empty grid lines. */
  placeholder?: Child
  legend?: Child
  notes?: string[]
  /** The same data as text; only read when shown. */
  table: (() => TableData) | null
  className?: string | undefined
  /** Measures the space for the plot; without it the content lays itself out. */
  plotRef?: (node: HTMLElement | null) => void
  content?: Child
}

/** Long texts make the chart taller instead of squeezing the plot. */
const minPlotHeight = (height = 0) => Math.min(170, height * 0.6)

/** Title, legend, plot, notes and the states around it: the same for every type. */
export function createFrame(host: Host): (props: FrameProps) => Element {
  let asTable = false
  const tableOf = memo((table: () => TableData, label: string) => dataTable(table(), label))

  const tableButton = (text: ChartText): Element => {
    const label = asTable ? text.showChart : text.showTable
    // Lines that cross would be darker there, as their color is see-through.
    const icon = asTable
      ? 'M2.5 2.5V13.5H13.5M5 10L8 6.5L10 8.5L13 4.5'
      : 'M2.5 3.5H13.5V12.5H2.5ZM6.5 4V12M3 6.5H6M7 6.5H13M3 9.5H6M7 9.5H13'
    return h(
      'button',
      {
        type: 'button',
        class: 'tc-tool',
        title: label,
        'aria-label': label,
        onclick() {
          asTable = !asTable
          host.refresh()
        },
      },
      h(
        'svg',
        { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
        h('path', { d: icon }),
      ),
    )
  }

  return ({
    options: { title, description, footnote, height: ownHeight },
    type,
    text,
    loading,
    problem,
    empty,
    defaultHeight,
    placeholder,
    legend,
    notes = [],
    table,
    className,
    plotRef,
    content,
  }) => {
    const id = host.id('title')
    const actions = host.actions()
    const height = ownHeight ?? defaultHeight
    const ready = !problem && !empty

    const hasHeader =
      title || description || actions || (ready ? legend || table : loading && !problem)
    const busy =
      loading && !empty && h('span', { key: 'busy', class: 'tc-loading', title: text.loading })

    let body: Child
    if (problem) body = problemState(problem, text)
    else if (empty)
      body = loading
        ? skeleton(text, placeholder)
        : h('p', { key: 'empty', class: 'tc-state' }, h('span', null, text.empty))
    else if (asTable && table) body = tableOf(table, title ?? type)
    else if (!plotRef) body = content
    else {
      const style = { ...KEEPS_SIZE, 'min-height': minPlotHeight(height) }
      body = h('div', { key: 'plot', class: 'tc-plot', style, ref: plotRef }, content)
    }

    return h(
      'figure',
      {
        class: className ? `tc ${className}` : 'tc',
        style: { 'min-height': height },
        'aria-busy': loading,
        ...(title ? { 'aria-labelledby': id } : { 'aria-label': type }),
      },
      hasHeader
        ? h(
            'div',
            { key: 'header', class: 'tc-header' },
            h(
              'div',
              { class: 'tc-heading' },
              title && h('div', { key: 'title', id, class: 'tc-title' }, title),
              description && h('p', { class: 'tc-description' }, description),
              ready && !asTable && legend,
            ),
            h('div', { class: 'tc-tools' }, busy, actions, ready && table && tableButton(text)),
          )
        : busy,
      body,
      ready && notes.length > 0 && h('p', { key: 'notes', class: 'tc-note' }, notes.join(' ')),
      footnote && h('figcaption', { class: 'tc-note' }, footnote),
    )
  }
}

/** In place of a chart that cannot be drawn. */
export function errorFrame(
  host: Host,
  props: HostProps,
  error: string | Error,
  { type, text, height }: { type: string; text: ChartText; height?: number | undefined },
): Element {
  const message = (typeof error === 'string' ? error : error.message) || text.error
  return createFrame(host)({
    options: readFrame(props as Props),
    type,
    text,
    loading: false,
    problem: { message },
    empty: false,
    defaultHeight: height,
    table: null,
    className: props.className,
  })
}

const skeleton = (text: ChartText, placeholder: Child): Element =>
  h(
    'div',
    { key: 'skeleton', class: 'tc-skeleton', role: 'status', 'aria-label': text.loading },
    placeholder ?? h('div', { class: 'tc-lines' }, h('i'), h('i'), h('i'), h('i')),
  )

const MAX_FIXES = 3

const problemState = ({ message, fixes = [] }: Problem, text: ChartText): Element =>
  h(
    'div',
    { key: 'problem', class: 'tc-state', role: 'alert' },
    h('strong', null, message),
    fixes.slice(0, MAX_FIXES).map((issue) => h('span', null, `${issue.message}. ${issue.fix}`)),
    fixes.length > MAX_FIXES && h('span', null, text.more(fixes.length - MAX_FIXES)),
  )
