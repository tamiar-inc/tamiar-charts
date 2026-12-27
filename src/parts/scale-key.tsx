import type { ReactElement } from 'react'
import type { Shades } from '../core/shades.ts'

const SIZE = 12

/** The legend of values that are shown as shades. */
export function ScaleKey({ steps, low, high }: Shades): ReactElement {
  return (
    <div className="tc-key tc-scale">
      <span>{low}</span>
      <svg
        className="tc-swatch"
        width={steps.length * SIZE}
        height={SIZE}
        role="img"
        aria-label="–"
      >
        {steps.map(({ fill, opacity }, index) => (
          <rect
            key={index}
            x={index * SIZE}
            width={SIZE - 1}
            height={SIZE}
            {...{ fill, opacity }}
          />
        ))}
      </svg>
      <span>{high}</span>
    </div>
  )
}
