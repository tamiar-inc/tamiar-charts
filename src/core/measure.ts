export type Measure = (text: string) => number

let context: CanvasRenderingContext2D | null | undefined

/** Text width in pixels; estimated where there is no canvas, e.g. on a server. */
export function createMeasure(font: string, size: number): Measure {
  if (context === undefined) {
    context =
      typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  }
  const widths = new Map<string, number>()
  return (text) => {
    let width = widths.get(text)
    if (width === undefined) {
      if (context) {
        context.font = `${size}px ${font}`
        // Digits of labels are all as wide as a zero.
        width = context.measureText(text.replace(/\d/g, '0')).width
      } else {
        width = 0
        for (const char of text) width += size * (char > '\u2e80' ? 1 : 0.58)
      }
      widths.set(text, width)
    }
    return width
  }
}

/** Shortens text with an ellipsis so that it fits. */
export function truncate(text: string, width: number, measure: Measure): string {
  if (measure(text) <= width) return text
  const chars = [...text]
  let low = 0
  let high = chars.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (measure(`${chars.slice(0, middle).join('').trimEnd()}…`) <= width) low = middle
    else high = middle - 1
  }
  return low === 0 ? '…' : `${chars.slice(0, low).join('').trimEnd()}…`
}
