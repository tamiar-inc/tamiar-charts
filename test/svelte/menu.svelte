<script lang="ts">
  import { setContext } from 'svelte'
  import { LineChart, type LineChartProps } from '../../src/svelte/index.ts'
  import MenuItem from './menu-item.svelte'

  const { data, onclick }: { data: LineChartProps; onclick: () => void } = $props()
  const count = $state({ value: 0 })
  setContext('count', count)
</script>

<LineChart {...data}>
  {#snippet actions()}
    <MenuItem />
    <button type="button" {onclick}>Close</button>
  {/snippet}
</LineChart>
<output>{count.value}</output>
