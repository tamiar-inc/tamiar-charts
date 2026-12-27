import type { ReactElement } from 'react'
import type { Rect } from '../core/layout.ts'
import type { Status } from '../core/read-graph.ts'
import { Change } from './change.tsx'

export type Card = Rect & {
  label: string
  /** Before the label, e.g. the number of a step. */
  badge?: string
  /** The number it is about. */
  value?: string
  /** After the value. */
  note?: string
  change?: { value: number; previous: number; text: string }
  status?: Status
  /** Stands back behind the others. */
  quiet?: boolean
}

/** Told apart by shape too. */
const icons: Record<Status, string> = {
  good: 'M8 1.5A6.5 6.5 0 1 1 7.99 1.5ZM5 8.2L7.2 10.4L11 6',
  warning: 'M8 2L14.5 13.5H1.5ZM8 6.5V9.5M8 11.3V11.8',
  bad: 'M8 1.5A6.5 6.5 0 1 1 7.99 1.5ZM5.7 5.7L10.3 10.3M10.3 5.7L5.7 10.3',
}

/** The nodes of a graph, as elements over the links on the canvas. */
export function Cards({ cards }: { cards: Card[] }): ReactElement {
  return (
    <div className="tc-cards" aria-hidden="true">
      {cards.map(
        ({ x, y, width, height, label, badge, value, note, change, status, quiet }, index) => (
          <div
            key={index}
            className={quiet ? 'tc-card tc-card-quiet' : 'tc-card'}
            style={{ left: x, top: y, width, height }}
          >
            <div className="tc-card-label">
              {badge && <b>{badge}</b>}
              <span>{label}</span>
              {status && (
                <svg className={`tc-${status}`} width="14" height="14" viewBox="0 0 16 16">
                  <path d={icons[status]} />
                </svg>
              )}
            </div>
            {value !== undefined && (
              <div className="tc-card-value">
                <strong>{value}</strong>
                {change && <Change {...change} />}
                {note && <span className="tc-muted">{note}</span>}
              </div>
            )}
          </div>
        ),
      )}
    </div>
  )
}
