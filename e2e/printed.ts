import { inflateSync } from 'node:zlib'

type Matrix = [number, number, number, number, number, number]

export type Printed = {
  /** The place and the red, green and blue, 0 to 1, of every plain rectangle. */
  boxes: { x: number; y: number; width: number; height: number; color: string }[]
  /** Where every text starts, on its baseline, and its color. */
  texts: { x: number; y: number; color: string }[]
}

/** Reads a PDF of Chrome, in pixels of the page. Chrome prints a canvas as shapes, not as an image. */
export function readPrinted(pdf: Buffer): Printed {
  const printed: Printed = { boxes: [], texts: [] }
  const file = pdf.toString('latin1')
  for (const match of file.matchAll(/\/FlateDecode[^]*?>> stream\n/g)) {
    const start = match.index + match[0].length
    const content = inflateSync(pdf.subarray(start, file.indexOf('\nendstream', start)))
    if (/^[.\d-]+ 0 0 [.\d-]+ 0 [.\d]+ cm\n/.test(content.toString('latin1'))) {
      readPage(content.toString('latin1'), printed)
    }
  }
  return printed
}

function readPage(content: string, { boxes, texts }: Printed): void {
  const [first, ...lines] = content.split('\n')
  // Points of the paper, 72 to the inch, from its lower edge up.
  const paper = Number(first!.split(' ')[0]) * (96 / 72)
  let matrix: Matrix = [paper, 0, 0, paper, 0, 0]
  let color = ''
  const saved: Matrix[] = []
  const place = (x: number, y: number) => ({
    x: matrix[0] * x + matrix[4],
    y: matrix[3] * y + matrix[5],
  })
  for (const line of lines) {
    const parts = line.split(' ')
    const values = parts.map(Number)
    const operator = parts.at(-1)
    if (operator === 'q') saved.push(matrix)
    else if (operator === 'Q') matrix = saved.pop() ?? matrix
    else if (operator === 'cm') {
      const { x, y } = place(values[4]!, values[5]!)
      matrix = [matrix[0] * values[0]!, 0, 0, matrix[3] * values[3]!, x, y]
    } else if (operator === 'rg') color = parts.slice(-4, -1).join(' ')
    else if (operator === 'Tm') texts.push({ ...place(values[4]!, values[5]!), color })
    else if (operator === 're') {
      const [x, y, width, height] = values as [number, number, number, number]
      boxes.push({
        ...place(x, y),
        width: width * matrix[0],
        height: height * matrix[3],
        color,
      })
    }
  }
}
