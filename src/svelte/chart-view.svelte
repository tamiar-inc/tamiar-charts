<script lang="ts">
  import { type Snippet, untrack } from 'svelte'
  import type { ChartHost } from '../create-chart.ts'
  import type { ChartComponent } from '../view/chart.ts'
  import { chartPropsOf, createChart, getConfig } from './core.ts'

  type Props = {
    component: ChartComponent<object>
    /** What the user of the chart gives, maybe with any key that a model wrote. */
    given: { actions?: Snippet }
  }

  const { component, given }: Props = $props()
  const idPrefix = $props.id()
  const config = getConfig()
  let container: HTMLElement
  let target = $state.raw<HTMLElement | null>(null)
  // One for good: the core gives the place again to a new one, and `actions` would lose the focus.
  const setTarget = (node: HTMLElement | null) => (target = node)

  const actions = $derived(typeof given.actions === 'function' ? given.actions : null)
  const chartProps = $derived(chartPropsOf(given))
  const chartHost: ChartHost = $derived({
    ...config(),
    idPrefix,
    onActionsTarget: actions ? setTarget : null,
  })
  const chart = untrack(() => createChart(component, chartProps, chartHost))
  // Only a server needs it. The browser keeps what is there, but takes nothing over for an empty text.
  const markup = typeof document === 'undefined' ? chart.prerender() : ' '

  // Before it is mounted, this only gives it the current props.
  $effect(() => chart.update(chartProps, chartHost))
  $effect(() => {
    chart.mount(container)
    // Svelte removes the elements itself.
    return chart.pause
  })

  const moveTo = (place: HTMLElement) => (node: HTMLElement) => place.append(node)
</script>

<!-- svelte-ignore hydration_html_changed -->
<div class="tc-host" bind:this={container}>{@html markup}</div>
{#if target && actions}
  <span class="tc-host" {@attach moveTo(target)}>{@render actions()}</span>
{/if}
