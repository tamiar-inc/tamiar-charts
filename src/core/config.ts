import type { ChartText } from './text.ts'
import { mergeThemes, type Theme, type ThemeMode } from './theme.ts'

/** What many charts have in common, and the provider of a framework gives to all charts inside. */
export type ChartConfig = {
  /** BCP 47 language of numbers and dates. Default: en-US. */
  locale?: string | undefined
  /** Replaces words the charts say on their own. */
  text?: Partial<ChartText> | undefined
  /** Colors; what is not set blends into the page. */
  theme?: Theme | undefined
  /** Which colors of the theme. Default: those of the `color-scheme` of the page. */
  mode?: ThemeMode | undefined
}

/** For providers in each other: what the inner one does not set is as around it. */
export const mergeConfigs = (outer: ChartConfig, inner: ChartConfig): ChartConfig => ({
  locale: inner.locale ?? outer.locale,
  text: { ...outer.text, ...inner.text },
  theme: mergeThemes(outer.theme, inner.theme),
  mode: inner.mode ?? outer.mode,
})
