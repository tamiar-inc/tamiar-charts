import type { ReactElement } from 'react'

/** A change with its direction as an arrow. */
export function Change({
  value,
  previous,
  text,
}: {
  value: number
  previous: number
  text: string
}): ReactElement {
  const arrow =
    value > previous ? 'M0 6L4 0L8 6Z' : value < previous ? 'M0 0L4 6L8 0Z' : 'M0 2H8V4H0Z'
  return (
    <span className="tc-delta">
      <svg width="8" height="6" aria-hidden="true">
        <path d={arrow} />
      </svg>
      {text}
    </span>
  )
}
