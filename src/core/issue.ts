/** Something wrong with a spec, written so that a model can correct it. */
export type Issue = {
  /** Where, e.g. `series[0].values[3]`; empty for the spec itself. */
  path: string
  message: string
  fix: string
}

export type Report = (path: string, message: string, fix: string) => void
