import { area, line } from 'd3-shape'
import type { Mark } from './marks.ts'

const DIMMED = 0.15

export type PaintOptions = {
  /** Pixels of the canvas per pixel of the page. */
  ratio: number
  /** First row of the plot that is on this canvas, in pixels of the canvas. */
  offset: number
  /** The series to bring forward, if any. */
  emphasis: string | null
  /** The canvas does not know variables. */
  resolve: (color: string) => string
}

/** The only place that draws on a canvas. */
export function paint(
  context: CanvasRenderingContext2D,
  marks: Mark[],
  { ratio, offset, emphasis, resolve }: PaintOptions,
): void {
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const mark of marks) {
    const { fill, stroke, series, lineWidth = 1, opacity = 1 } = mark
    const path = trace(mark, ratio)
    const dimmed = emphasis !== null && series !== undefined && series !== emphasis
    context.globalAlpha = dimmed ? opacity * DIMMED : opacity
    if (fill) context.fillStyle = resolve(fill)
    if (stroke) {
      context.strokeStyle = resolve(stroke)
      context.setLineDash(mark.dash ?? [])
    }
    const drawAt = (x: number, y: number, scale: number) => {
      const size = ratio * scale
      context.setTransform(size, 0, 0, size, x * ratio, y * ratio - offset)
      if (fill) context.fill(path)
      if (!stroke) return
      context.lineWidth = lineWidth / scale
      context.stroke(path)
    }
    if (mark.kind === 'points') {
      mark.x.forEach((x, index) => drawAt(x, mark.y[index]!, mark.scale[index]!))
    } else if (mark.kind === 'path') drawAt(mark.x, mark.y, mark.scale ?? 1)
    else drawAt(0, 0, 1)
  }
}

const isKnown = (value: number) => !Number.isNaN(value)

function trace(mark: Mark, ratio: number): Path2D {
  if (mark.kind === 'path' || mark.kind === 'points') return new Path2D(mark.path)
  const path = new Path2D()
  // d3 only draws a path, but its types ask for a whole context.
  const target = path as unknown as CanvasRenderingContext2D
  if (mark.kind === 'line') {
    line<number>((_, index) => mark.x[index]!, Number)
      .defined(isKnown)
      .context(target)(mark.y)
  } else if (mark.kind === 'area') {
    area<number>(
      (_, index) => mark.x[index]!,
      (_, index) => mark.low[index]!,
      Number,
    )
      .defined(isKnown)
      .context(target)(mark.high)
  } else if (mark.sharp) {
    const [left, width] = snap(mark.x, mark.width, ratio)
    const [top, height] = snap(mark.y, mark.height, ratio)
    path.rect(left, top, width, height)
  } else if (mark.radii) path.roundRect(mark.x, mark.y, mark.width, mark.height, mark.radii)
  else path.rect(mark.x, mark.y, mark.width, mark.height)
  return path
}

function snap(start: number, size: number, ratio: number): [start: number, size: number] {
  const from = Math.round(start * ratio)
  const to = Math.max(from + 1, Math.round((start + size) * ratio))
  return [from / ratio, (to - from) / ratio]
}
