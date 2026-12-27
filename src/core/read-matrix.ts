import type { ValueFormat, XFormat } from './format.ts'
import { createReader, type FrameOptions, type Props, type Read, type Value } from './read.ts'
import type { XValue } from './x.ts'

export type MatrixOptions = {
  frame: FrameOptions
  format: ValueFormat
  xFormat?: XFormat
  x: XValue[]
  y: XValue[]
  /** A row per y, with a value per x. */
  values: Value[][]
  xLabel?: string
  yLabel?: string
  legend?: boolean
}

export function readMatrix(props: Props, loading = false): Read<MatrixOptions> {
  const read = createReader(props, loading)
  const x = read.places('x')
  const y = read.places('y')
  const values = read
    .list(props.values, 'values', 'rows, each an array of numbers')
    .map((row, index) => read.values(row, `values[${index}]`))
  const missing = (key: string, count: number) => {
    if (count > 0 || !values.some((row) => row.some((value) => value !== null))) return
    read.reportMissing(key, `${key} is missing`, 'Give an array of strings or numbers.')
  }
  missing('x', x.length)
  missing('y', y.length)
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      xFormat: read.xFormat(),
      x,
      y,
      values,
      xLabel: read.text('xLabel'),
      yLabel: read.text('yLabel'),
      legend: read.flag(props.legend, 'legend'),
    },
    issues: read.issues,
  }
}
