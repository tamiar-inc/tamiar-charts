import { createContext, type ReactElement, type ReactNode, useContext, useMemo } from 'react'
import type { ChartHost } from '../create-chart.ts'
import type { ChartText } from '../core/text.ts'

export const ConfigContext = createContext<Pick<ChartHost, 'locale' | 'text'>>({})

export type ChartProviderProps = {
  /** BCP 47 language of numbers and dates. Default: en-US. */
  locale?: string
  /** Replaces words the charts say on their own. */
  text?: Partial<ChartText>
  children?: ReactNode
}

/** Sets the language of all charts inside. */
export function ChartProvider({ locale, text, children }: ChartProviderProps): ReactElement {
  const outer = useContext(ConfigContext)
  const config = useMemo(
    () => ({ locale: locale ?? outer.locale, text: { ...outer.text, ...text } }),
    [locale, text, outer],
  )
  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>
}
