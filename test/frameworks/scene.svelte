<script lang="ts">
  import { ChartProvider, LineChart } from '../../src/svelte/index.ts'
  import Counter from './counter.svelte'
  import type { Scene } from './scene.ts'

  const { first }: { first: Scene } = $props()
  // svelte-ignore state_referenced_locally
  const scene = $state(first)

  export const change = (edit: (scene: Scene) => void) => edit(scene)
</script>

{#snippet counter()}<Counter />{/snippet}

{#snippet inside(depth: number)}
  {#if depth < scene.providers.length}
    <ChartProvider {...scene.providers[depth]}>{@render inside(depth + 1)}</ChartProvider>
  {:else}
    {#each scene.charts as { props: { onSelect, ...props }, hasCounter }, index (index)}
      <LineChart
        {...props}
        {...onSelect && { onselect: onSelect }}
        {...hasCounter && { actions: counter }}
      />
    {/each}
  {/if}
{/snippet}

{@render inside(0)}
