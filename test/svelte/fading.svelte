<script lang="ts">
  import { fade } from 'svelte/transition'
  import { ChartProvider, LineChart, type LineChartProps } from '../../src/svelte/index.ts'

  const { data, state }: { data: LineChartProps; state: { isShown: boolean } } = $props()
</script>

<ChartProvider mode="dark">
  {#if state.isShown}
    <div class="fading" transition:fade={{ duration: 200 }}><LineChart {...data} /></div>
  {/if}
</ChartProvider>
