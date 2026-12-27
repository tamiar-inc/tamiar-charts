/** What the `.svelte` files use of the core. They are published as they are, so they need one file. */
import { getContext, setContext } from 'svelte'
import { classNameOf } from '../core/class-name.ts'
import type { ChartConfig } from '../core/config.ts'
import { copySpec } from '../core/copy-spec.ts'
import type { HostProps } from '../core/host-props.ts'

export { mergeConfigs } from '../core/config.ts'
export { createChart } from '../create-chart.ts'
export { copySpec }

const configKey = Symbol('charts')

export const getConfig = (): (() => ChartConfig) =>
  getContext<(() => ChartConfig) | undefined>(configKey) ?? (() => ({}))

export const setConfig = (config: () => ChartConfig) => setContext(configKey, config)

type Given = HostProps & { actions?: unknown; class?: unknown; onselect?: unknown }

/** The props as the core has them. */
export function chartPropsOf(given: Given): HostProps {
  const { actions: _actions, class: classes, onselect, ...props } = given
  return copySpec({
    ...props,
    className: classNameOf([props.className, classes]) || undefined,
    onSelect: onselect,
  })
}
