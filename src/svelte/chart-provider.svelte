<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ChartConfig } from '../core/config.ts'
  import { copySpec, getConfig, mergeConfigs, setConfig } from './core.ts'

  const { children, ...own }: ChartConfig & { children?: Snippet } = $props()
  const outer = getConfig()
  const config = $derived(mergeConfigs(outer(), copySpec(own)))
  setConfig(() => config)
</script>

{@render children?.()}
