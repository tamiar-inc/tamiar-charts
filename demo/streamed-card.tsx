import { type ReactElement, useEffect, useMemo, useState } from 'react'
import { type ChartProps, trimPartialSpec } from '../src/index.ts'
import { ChartRenderer } from '../src/openui/index.ts'
import { Chart } from '../src/react/index.ts'
import { createDemoLibrary } from './openui/library.tsx'
import { writeProgram } from './openui/write-program.ts'
import { parsePartialJson } from './partial-json.ts'

const library = createDemoLibrary()

type Format = {
  write: (chart: ChartProps) => string
  draw: (text: string, isStreaming: boolean) => ReactElement
}

/** The ways a model can write a chart, and what draws the text that is there so far. */
export const formats = {
  JSON: {
    write: (chart) => JSON.stringify(chart),
    draw: (text, isStreaming) => {
      const spec = parsePartialJson(text) as ChartProps
      return <Chart {...(isStreaming ? { ...trimPartialSpec(spec), loading: true } : spec)} />
    },
  },
  'OpenUI Lang': {
    write: (chart) => writeProgram(chart),
    draw: (text, isStreaming) => (
      <ChartRenderer library={library} response={text} isStreaming={isStreaming} />
    ),
  },
} satisfies Record<string, Format>

export type FormatName = keyof typeof formats

type StreamedCardProps = {
  name: string
  chart: ChartProps
  /** The share of the text that is there at first. */
  streamed: number
  format: FormatName
  playing: boolean
}

export function StreamedCard({ name, chart, streamed, format, playing }: StreamedCardProps) {
  const [share, setShare] = useState(streamed)
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setShare((old) => (old >= 1 ? 0 : old + 0.01)), 60)
    return () => clearInterval(timer)
  }, [playing])

  const { write, draw } = formats[format]
  const text = useMemo(() => write(chart), [write, chart])
  const end = Math.floor(text.length * Math.min(share, 1))
  const written = text.slice(0, end)
  return (
    <section data-story={name} className="streamed">
      <h2>{name}</h2>
      <div className="card">{draw(written, end < text.length)}</div>
      <pre>
        <mark>{written}</mark>
        {text.slice(end)}
      </pre>
    </section>
  )
}
