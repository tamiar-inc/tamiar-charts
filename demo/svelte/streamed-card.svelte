<script lang="ts">
  import { type ChartProps, trimPartialSpec } from '../../src/index.ts'
  import { Chart } from '../../src/svelte/index.ts'
  import { parsePartialJson } from '../partial-json.ts'

  type Props = {
    name: string
    chart: ChartProps
    /** The share of the text that is there at first. */
    streamed: number
    playing: boolean
  }

  const { name, chart, streamed, playing }: Props = $props()

  // svelte-ignore state_referenced_locally
  let share = $state(streamed)
  $effect(() => {
    if (!playing) return
    const timer = setInterval(() => (share = share >= 1 ? 0 : share + 0.01), 60)
    return () => clearInterval(timer)
  })

  const text = $derived(JSON.stringify(chart))
  const end = $derived(Math.floor(text.length * Math.min(share, 1)))
  const written = $derived(text.slice(0, end))
  const isStreaming = $derived(end < text.length)
  const spec = $derived.by(() => {
    const partial = parsePartialJson(written) as ChartProps
    return isStreaming ? trimPartialSpec(partial) : partial
  })
</script>

<section data-story={name} class="streamed">
  <h2>{name}</h2>
  <div class="card"><Chart {...spec} loading={isStreaming} /></div>
  <pre><mark>{written}</mark>{text.slice(end)}</pre>
</section>
