/** Props of every chart that only code can give; they are not part of the spec. */
export type HostProps = {
  /** Data is on its way: shows a placeholder, or what has arrived so far. */
  loading?: boolean | undefined
  /** Shown instead of the chart, e.g. why a request failed. */
  error?: string | Error | null | undefined
  /** BCP 47 language of numbers and dates; default from the provider. */
  locale?: string | undefined
  className?: string | undefined
}
