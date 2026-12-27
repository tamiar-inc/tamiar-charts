import type { Props } from './read.ts'
import type { Theme, ThemeMode } from './theme.ts'

/** Props of every chart that only code can give; they are not part of the spec. */
export type HostProps = {
  /** Data is on its way: shows a placeholder, or what has arrived so far. */
  loading?: boolean | undefined
  /** Shown instead of the chart, e.g. why a request failed. */
  error?: string | Error | null | undefined
  /** BCP 47 language of numbers and dates; default from the provider. */
  locale?: string | undefined
  className?: string | undefined
  /** Colors that differ from those of the provider. */
  theme?: Theme | undefined
  /** Default from the provider, then the `color-scheme` of the page. */
  mode?: ThemeMode | undefined
}

const hostProps = new Set(['loading', 'error', 'locale', 'className', 'theme', 'mode', 'onSelect'])

/** The part of the props that is the spec. */
export const specOf = (props: object): Props =>
  Object.fromEntries(Object.entries(props).filter(([key]) => !hostProps.has(key)))
