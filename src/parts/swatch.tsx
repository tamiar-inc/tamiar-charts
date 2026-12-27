import type { ReactElement } from 'react'
import type { Swatch as SwatchData } from '../core/describe.ts'
import { colors, lineStyles, symbolPath, TARGET_WIDTH } from '../core/marks.ts'

/** The key of a series, the same in legend and tooltip. */
export function Swatch({ kind, color, slot }: SwatchData): ReactElement {
  const line = kind in lineStyles ? lineStyles[kind as keyof typeof lineStyles] : null
  return (
    <svg className="tc-swatch" width="14" height="12" viewBox="-7 -6 14 12" aria-hidden="true">
      {line && (
        <path
          d="M-7 0H7"
          stroke={color}
          strokeWidth={line.lineWidth}
          strokeLinecap="round"
          strokeDasharray={line.dash?.join(' ')}
          opacity={line.opacity}
        />
      )}
      {(kind === 'line' || kind === 'point') && (
        <path d={symbolPath(slot)} fill={color} transform="scale(0.85)" />
      )}
      {kind === 'fill' && <rect x="-5" y="-5" width="10" height="10" rx="2" fill={color} />}
      {kind === 'empty' && (
        <rect x="-4.5" y="-4.5" width="9" height="9" rx="2" fill="none" stroke={color} />
      )}
      {kind === 'target' && <path d="M-6 0H6" stroke={colors.text} strokeWidth={TARGET_WIDTH} />}
    </svg>
  )
}
