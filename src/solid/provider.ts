import type { JSX } from '@solidjs/web'
import { createComponent, createContext, createMemo, omit, useContext } from 'solid-js'
import { type ChartConfig, mergeConfigs } from '../core/config.ts'
import { snapshot } from './snapshot.ts'

const ConfigContext = /* @__PURE__ */ createContext<() => ChartConfig>(() => ({}))

export const useConfig = () => useContext(ConfigContext)

export type ChartProviderProps = ChartConfig & { children?: JSX.Element }

/** Sets language, words and colors of all charts inside. */
export function ChartProvider(props: ChartProviderProps): JSX.Element {
  const outer = useConfig()
  const own = omit(props, 'children')
  const config = createMemo(() => mergeConfigs(outer(), snapshot({ ...own })))
  return createComponent(ConfigContext, {
    value: config,
    get children() {
      return props.children
    },
  })
}
