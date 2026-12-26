import { createContext, type ReactElement, type ReactNode, useContext, useMemo } from 'react'
import { type ChartText, defaultText } from '../core/text.ts'
import { useUnchanged } from './use-spec.ts'

type Config = { locale: string; text: ChartText }

const DEFAULT_LOCALE = 'en-US'
const ConfigContext = createContext<Config>({ locale: DEFAULT_LOCALE, text: defaultText })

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
  const words = useUnchanged(text)
  const config = useMemo(
    () => ({ locale: locale ?? outer.locale, text: { ...outer.text, ...words } }),
    [locale, words, outer],
  )
  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>
}

function isLocale(locale: unknown): locale is string {
  try {
    return typeof locale === 'string' && Intl.getCanonicalLocales(locale).length === 1
  } catch {
    return false
  }
}

export function useChartConfig(locale?: string): Config {
  const config = useContext(ConfigContext)
  const wanted = locale ?? config.locale
  return { text: config.text, locale: isLocale(wanted) ? wanted : DEFAULT_LOCALE }
}
