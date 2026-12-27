import { createContext, type ReactElement, type ReactNode, useContext, useMemo } from 'react'
import { type ChartConfig, mergeConfigs } from '../core/config.ts'
import { useUnchanged } from './use-unchanged.ts'

export const ConfigContext = createContext<ChartConfig>({})

export type ChartProviderProps = ChartConfig & { children?: ReactNode }

/** Sets language, words and colors of all charts inside. */
export function ChartProvider({ children, ...config }: ChartProviderProps): ReactElement {
  const outer = useContext(ConfigContext)
  const own = useUnchanged<ChartConfig>(config)
  const merged = useMemo(() => mergeConfigs(outer, own), [outer, own])
  return <ConfigContext.Provider value={merged}>{children}</ConfigContext.Provider>
}
