import type { ReactElement } from 'react'
import type { Swatch as SwatchData } from '../core/describe.ts'

/** One shape per palette place, so that lines differ by more than color. */
const shapes = [
  'M4 0A4 4 0 1 1 -4 0A4 4 0 1 1 4 0Z',
  'M-3.5 -3.5H3.5V3.5H-3.5Z',
  'M0 -4.5L4.6 3.6H-4.6Z',
  'M0 -5L5 0L0 5L-5 0Z',
  'M0 4.5L4.6 -3.6H-4.6Z',
  'M-1.6 -4.6H1.6V-1.6H4.6V1.6H1.6V4.6H-1.6V1.6H-4.6V-1.6H-1.6Z',
  'M-4.8 -2.2H4.8V2.2H-4.8Z',
  'M-2.2 -4.8H2.2V4.8H-2.2Z',
]

export const markerPath = (slot: number): string => shapes[(slot - 1) % shapes.length]!

/** The key of a series, the same in legend and tooltip. */
export function Swatch({ kind, color, slot }: SwatchData): ReactElement {
  return (
    <svg className="tc-swatch" width="14" height="12" viewBox="-7 -6 14 12" aria-hidden="true">
      {kind === 'line' && <path className="tc-line" d="M-7 0H7" stroke={color} />}
      {kind === 'line' && <path d={markerPath(slot)} fill={color} transform="scale(0.85)" />}
      {kind === 'fill' && <rect x="-5" y="-5" width="10" height="10" rx="2" fill={color} />}
      {kind === 'previous' && <path className="tc-previous" d="M-7 0H7" stroke={color} />}
      {kind === 'target' && <path className="tc-target" d="M-6 0H6" />}
      {kind === 'incomplete' && <path className="tc-line tc-dashed" d="M-7 0H7" stroke={color} />}
    </svg>
  )
}
