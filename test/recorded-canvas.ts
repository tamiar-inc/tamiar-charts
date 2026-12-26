import { vi } from 'vitest'

type Step = [name: string, ...args: number[]]

/** What a canvas was told to draw, with the settings at that time. */
export type Drawn = {
  by: 'fill' | 'stroke'
  color: string
  steps: Step[]
  alpha: number
  lineWidth: number
  dash: number[]
  transform: number[]
}

class RecordedPath {
  steps: Step[]
  constructor(path?: string) {
    this.steps = path === undefined ? [] : [[path]]
  }
  moveTo = (...args: number[]) => this.steps.push(['moveTo', ...args])
  lineTo = (...args: number[]) => this.steps.push(['lineTo', ...args])
  closePath = () => this.steps.push(['closePath'])
  rect = (...args: number[]) => this.steps.push(['rect', ...args])
  roundRect = (...args: number[]) => this.steps.push(['roundRect', ...args])
}

export function recordedContext(): { context: CanvasRenderingContext2D; drawn: Drawn[] } {
  vi.stubGlobal('Path2D', RecordedPath)
  const drawn: Drawn[] = []
  let transform: number[] = []
  let dash: number[] = []
  const record = (by: Drawn['by'], color: string, { steps }: RecordedPath) => {
    const { globalAlpha: alpha, lineWidth } = context
    drawn.push({ by, color, steps, alpha, lineWidth, dash, transform })
  }
  const context = {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    setTransform: (...args: number[]) => (transform = args),
    setLineDash: (given: number[]) => (dash = given),
    fill: (path: RecordedPath) => record('fill', context.fillStyle, path),
    stroke: (path: RecordedPath) => record('stroke', context.strokeStyle, path),
    measureText: (text: string) => ({ width: text.length * 6 }),
  }
  return { context: context as unknown as CanvasRenderingContext2D, drawn }
}
