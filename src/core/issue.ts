/** Something wrong with a spec, written so that a model can correct it. */
export type Issue = {
  /** Where, e.g. `series[0].values[3]`; empty for the spec itself. */
  path: string
  message: string
  fix: string
}

export type Report = (path: string, message: string, fix: string) => void

/** Adds to the issues, once per place. */
export const reporter =
  (issues: Issue[]): Report =>
  (path, message, fix) => {
    if (!issues.some((issue) => issue.path === path)) issues.push({ path, message, fix })
  }
