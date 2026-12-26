import { type ReactElement, type ReactNode, type RefCallback, useId, useState } from 'react'
import type { TableData } from '../core/describe.ts'
import type { Issue } from '../core/issue.ts'
import type { FrameOptions } from '../core/read.ts'
import type { ChartText } from '../core/text.ts'
import { DataTable } from './data-table.tsx'

/** Props of every chart that only React code can give; they are not part of the spec. */
export type ChartExtras = {
  /** Data is on its way: shows a placeholder, or what has arrived so far. */
  loading?: boolean | undefined
  /** Shown instead of the chart, e.g. why a request failed. */
  error?: string | Error | null | undefined
  /** BCP 47 language of numbers and dates; default from ChartProvider. */
  locale?: string | undefined
  /** Placed at the top right, e.g. a menu. */
  actions?: ReactNode
  className?: string | undefined
}

export type Problem = { message: string; fixes?: Issue[] }

export type FrameProps = Omit<ChartExtras, 'locale' | 'loading' | 'error'> & {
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
  placeholder?: ReactNode
  legend?: ReactNode
  notes?: string[]
  /** The same data as text; only read when shown. */
  table: (() => TableData) | null
  /** Measures the space for the plot; without it the children lay themselves out. */
  plotRef?: RefCallback<HTMLElement>
  children: ReactNode
}

/** Long texts make the chart taller instead of squeezing the plot. */
const minPlotHeight = (height = 0) => Math.min(170, height * 0.6)

/** Title, legend, plot, notes and the states around it: the same for every type. */
export function Frame({
  options,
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
  actions,
  className,
  plotRef,
  children,
}: FrameProps): ReactElement {
  const id = useId()
  const [asTable, setAsTable] = useState(false)
  const { title, description, footnote } = options
  const height = options.height ?? defaultHeight
  const ready = !problem && !empty

  const hasHeader =
    title || description || actions || (ready ? legend || table : loading && !problem)
  const busy = loading && !empty && <span className="tc-loading" title={text.loading} />

  let body: ReactNode
  if (problem) body = <ProblemState {...problem} text={text} />
  else if (empty)
    body = loading ? (
      <Skeleton text={text}>{placeholder}</Skeleton>
    ) : (
      <p className="tc-state">{text.empty}</p>
    )
  else if (asTable && table) body = <DataTable {...table()} label={title ?? type} />
  else if (!plotRef) body = children
  else {
    body = (
      <div className="tc-plot" ref={plotRef} style={{ minHeight: minPlotHeight(height) }}>
        {children}
      </div>
    )
  }

  return (
    <figure
      className={className ? `tc ${className}` : 'tc'}
      style={{ minHeight: height }}
      aria-busy={loading}
      {...(title ? { 'aria-labelledby': id } : { 'aria-label': type })}
    >
      {hasHeader ? (
        <div className="tc-header">
          <div className="tc-heading">
            {title && (
              <div id={id} className="tc-title">
                {title}
              </div>
            )}
            {description && <p className="tc-description">{description}</p>}
            {ready && !asTable && legend}
          </div>
          <div className="tc-tools">
            {busy}
            {actions}
            {ready && table && (
              <button
                type="button"
                className="tc-tool"
                title={asTable ? text.showChart : text.showTable}
                aria-label={asTable ? text.showChart : text.showTable}
                onClick={() => setAsTable(!asTable)}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d={
                      asTable
                        ? 'M2.5 13.5V2.5M2.5 13.5H13.5M5 10L8 6.5L10 8.5L13 4.5'
                        : 'M2.5 3.5H13.5V12.5H2.5ZM2.5 6.5H13.5M2.5 9.5H13.5M6.5 3.5V12.5'
                    }
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      ) : (
        busy
      )}
      {body}
      {ready && notes.length > 0 && <p className="tc-note">{notes.join(' ')}</p>}
      {footnote && <figcaption className="tc-note">{footnote}</figcaption>}
    </figure>
  )
}

function Skeleton({ text, children }: { text: ChartText; children: ReactNode }): ReactElement {
  return (
    <div className="tc-skeleton" role="status" aria-label={text.loading}>
      {children ?? (
        <div className="tc-lines">
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  )
}

const MAX_FIXES = 3

function ProblemState({ message, fixes = [], text }: Problem & { text: ChartText }): ReactElement {
  return (
    <div className="tc-state" role="alert">
      <strong>{message}</strong>
      {fixes.slice(0, MAX_FIXES).map((issue) => (
        <span key={issue.path}>
          {issue.message}. {issue.fix}
        </span>
      ))}
      {fixes.length > MAX_FIXES && <span>{text.more(fixes.length - MAX_FIXES)}</span>}
    </div>
  )
}
