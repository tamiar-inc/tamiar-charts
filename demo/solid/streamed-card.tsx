/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal } from 'solid-js'
import { type ChartProps, trimPartialSpec } from '../../src/index.ts'
import { Chart } from '../../src/solid/index.ts'
import { parsePartialJson } from '../partial-json.ts'

type StreamedCardProps = {
  name: string
  chart: ChartProps
  /** The share of the text that is there at first. */
  streamed: number
  playing: boolean
}

export function StreamedCard(props: StreamedCardProps) {
  const [share, setShare] = createSignal(() => props.streamed)
  createEffect(
    () => props.playing,
    (playing) => {
      if (!playing) return
      const timer = setInterval(() => setShare((now) => (now >= 1 ? 0 : now + 0.01)), 60)
      return () => clearInterval(timer)
    },
  )
  const text = createMemo(() => JSON.stringify(props.chart))
  const end = () => Math.floor(text().length * Math.min(share(), 1))
  const isStreaming = () => end() < text().length
  const spec = createMemo(() => {
    const partial = parsePartialJson(text().slice(0, end())) as ChartProps
    return isStreaming() ? trimPartialSpec(partial) : partial
  })
  return (
    <section data-story={props.name} class="streamed">
      <h3>{props.name}</h3>
      <div class="card">
        <Chart {...spec()} loading={isStreaming()} />
      </div>
      <pre>
        <mark>{text().slice(0, end())}</mark>
        {text().slice(end())}
      </pre>
    </section>
  )
}
