import { sum } from 'd3-array'
import { trimDashes } from './elbow.ts'
import type { Rect } from './layout.ts'
import { colors, CUT_OUT, type Mark } from './marks.ts'

const DIMMED = 0.15

/** See-through, but no darker where they cross: they replace what they are drawn on. */
const tints = new Set([colors.rule, colors.axis])

export type PaintOptions = {
  /** Pixels of the canvas per pixel of the page. */
  ratio: number
  /** The part of the plot that is on this canvas, in pixels of the canvas. */
  area: Rect
  /** The series to bring forward, if any. */
  emphasis: string | null
  /**
   * Painted in place of cutting out, for paper: in a PDF of Chrome, every cut nests all that was
   * drawn before once more, until no reader can open it. Lines that cross are darker there.
   */
  ground?: string | undefined
  /** The canvas does not know variables. */
  resolve: (color: string) => string
}

/** The only place that draws on a canvas. */
export function paint(
  context: CanvasRenderingContext2D,
  marks: Mark[],
  { ratio, area, emphasis, ground, resolve }: PaintOptions,
): void {
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const mark of marks) {
    const { fill, stroke, series, lineWidth = 1, opacity = 1 } = mark
    const path = trace(mark, ratio, area)
    const dimmed = emphasis !== null && series !== undefined && series !== emphasis
    context.globalAlpha = dimmed ? opacity * DIMMED : opacity
    if (stroke) context.setLineDash(mark.dash ?? [])
    const put = (color: string, by: 'fill' | 'stroke') => {
      const draw = (style: string, mode: GlobalCompositeOperation) => {
        context.globalCompositeOperation = mode
        context[`${by}Style`] = style
        context[by](path)
      }
      if (!ground && (color === CUT_OUT || tints.has(color))) draw('#000', 'destination-out')
      if (color !== CUT_OUT) draw(resolve(color), 'source-over')
      else if (ground) draw(resolve(ground), 'source-over')
    }
    const drawAt = (x: number, y: number, scale: number) => {
      const size = ratio * scale
      context.setTransform(size, 0, 0, size, x * ratio - area.x, y * ratio - area.y)
      if (fill) put(fill, 'fill')
      if (!stroke) return
      context.lineWidth = lineWidth / scale
      put(stroke, 'stroke')
    }
    if (mark.kind === 'points') {
      mark.x.forEach((x, index) => drawAt(x, mark.y[index]!, mark.scale[index]!))
    } else if (mark.kind === 'path') drawAt(mark.x, mark.y, mark.scale ?? 1)
    else drawAt(0, 0, 1)
  }
}

function trace(mark: Mark, ratio: number, area: Rect): Path2D {
  if (mark.kind === 'path' && mark.dash) {
    const [x, y] = [area.x / ratio - mark.x, area.y / ratio - mark.y]
    const box = { x, y, width: area.width / ratio, height: area.height / ratio }
    return new Path2D(trimDashes(mark.path, sum(mark.dash), box))
  }
  if (mark.kind === 'path' || mark.kind === 'points') return new Path2D(mark.path)
  const path = new Path2D()
  if (mark.kind === 'line') traceLine(path, mark.x, mark.y)
  else if (mark.kind === 'area') traceArea(path, mark.x, mark.low, mark.high)
  else if (mark.sharp) {
    const [left, width] = snap(mark.x, mark.width, ratio)
    const [top, height] = snap(mark.y, mark.height, ratio)
    path.rect(left, top, width, height)
  } else if (mark.radii) path.roundRect(mark.x, mark.y, mark.width, mark.height, mark.radii)
  else path.rect(mark.x, mark.y, mark.width, mark.height)
  return path
}

function traceLine(path: Path2D, x: number[], y: number[]): void {
  for (const [first, last] of findStretches(y)) {
    path.moveTo(x[first]!, y[first]!)
    for (let index = first + 1; index <= last; index++) path.lineTo(x[index]!, y[index]!)
    // One point alone is only drawn, as a dot, if its path is closed.
    if (first === last) path.closePath()
  }
}

function traceArea(path: Path2D, x: number[], low: number[], high: number[]): void {
  for (const [first, last] of findStretches(high)) {
    path.moveTo(x[first]!, high[first]!)
    for (let index = first + 1; index <= last; index++) path.lineTo(x[index]!, high[index]!)
    for (let index = last; index >= first; index--) path.lineTo(x[index]!, low[index]!)
    path.closePath()
  }
}

/** The first and last index of each run of values without a gap. */
function findStretches(values: number[]): [first: number, last: number][] {
  const stretches: [number, number][] = []
  values.forEach((value, index) => {
    if (Number.isNaN(value)) return
    const current = stretches.at(-1)
    if (current?.[1] === index - 1) current[1] = index
    else stretches.push([index, index])
  })
  return stretches
}

function snap(start: number, size: number, ratio: number): [start: number, size: number] {
  const from = Math.round(start * ratio)
  const to = Math.max(from + 1, Math.round((start + size) * ratio))
  return [from / ratio, (to - from) / ratio]
}
