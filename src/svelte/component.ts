import type { Component, Snippet } from 'svelte'
import type { ClassValue } from 'svelte/elements'
import type { ChartConfig } from '../core/config.ts'
import type { ChartComponent } from '../view/chart.ts'
import ChartView from './chart-view.svelte'

export type SvelteProps<Props> = Props extends unknown
  ? Omit<Props, 'onSelect'> & {
      class?: ClassValue | undefined
      /** Placed at the top right, e.g. a menu. */
      actions?: Snippet | undefined
    } & ('onSelect' extends keyof Props ? { onselect?: Props['onSelect'] } : {})
  : never

export type ChartProviderProps = ChartConfig & { children?: Snippet | undefined }

/** Has a name, so that the published types fit every version of Svelte. */
export interface SvelteChart<Props> extends Component<SvelteProps<Props>> {}

/** Makes a chart a component of Svelte. */
export const toSvelte = <Props extends object>(
  component: ChartComponent<Props>,
): SvelteChart<Props> =>
  // What is given stays in one prop, so no key of a spec is a prop of the view.
  ((internals, given) =>
    (ChartView as Component<{ component: ChartComponent<Props>; given: object }>)(internals, {
      component,
      given,
    })) as Component<SvelteProps<Props>>
