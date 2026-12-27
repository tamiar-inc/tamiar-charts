/** Shapes in pixels of the plot. */
type Shape =
  /** Through all points; NaN is a gap. */
  | { kind: 'line'; x: number[]; y: number[] }
  | { kind: 'area'; x: number[]; low: number[]; high: number[] }
  | {
      kind: 'box'
      x: number
      y: number
      width: number
      height: number
      /** From the top left corner clockwise. */
      radii?: number[]
      /** On whole pixels of the screen, and never thinner than one. */
      sharp?: boolean
    }
  /** An SVG path around (x, y). */
  | { kind: 'path'; path: string; x: number; y: number; scale?: number }
  /** The same path around many places. */
  | { kind: 'points'; path: string; x: number[]; y: number[]; scale: number[] }

export type Style = {
  /** CSS colors, variables included, or `CUT_OUT`. */
  fill?: string
  stroke?: string
  lineWidth?: number
  dash?: number[]
  opacity?: number
  /** Name of the series that is emphasized or steps back with this mark. */
  series?: string
}

/** What a chart type gives to be painted, as plain data. Later marks cover earlier ones. */
export type Mark = Shape & Style

/** An SVG element over the canvas that shows the active place, by its attributes. */
export type Highlight = { class: string } & (
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill?: string }
  | { kind: 'path'; d: string; transform?: string; 'vector-effect'?: string }
)

/** In place of a color: takes away what is painted there, so that the page behind shows. */
export const CUT_OUT = 'cut-out'

export const colors = {
  /** Of what lies over the page, and the nearest there is to its ground. */
  surface: 'var(--tc-surface)',
  text: 'var(--tc-fg)',
  muted: 'var(--tc-dim)',
  rule: 'var(--tc-rule)',
  axis: 'var(--tc-axis)',
}

/** The same on the canvas, in the legend and in the tooltip. */
export const lineStyles: Record<
  'line' | 'incomplete' | 'previous' | 'component' | 'driver',
  Pick<Style, 'lineWidth' | 'dash' | 'opacity'>
> = {
  line: { lineWidth: 2 },
  incomplete: { lineWidth: 2, dash: [4, 5] },
  previous: { lineWidth: 1, opacity: 0.6 },
  component: { lineWidth: 1.5 },
  driver: { lineWidth: 1.5, dash: [3, 4] },
}
export const TARGET_WIDTH = 2

/** One shape per palette place, so that lines differ by more than color. */
const symbols = [
  'M4 0A4 4 0 1 1 -4 0A4 4 0 1 1 4 0Z',
  'M-3.5 -3.5H3.5V3.5H-3.5Z',
  'M0 -4.5L4.6 3.6H-4.6Z',
  'M0 -5L5 0L0 5L-5 0Z',
  'M0 4.5L4.6 -3.6H-4.6Z',
  'M-1.6 -4.6H1.6V-1.6H4.6V1.6H1.6V4.6H-1.6V1.6H-4.6V-1.6H-1.6Z',
  'M-4.8 -2.2H4.8V2.2H-4.8Z',
  'M-2.2 -4.8H2.2V4.8H-2.2Z',
]

export const symbolPath = (slot: number): string => symbols[(slot - 1) % symbols.length]!
