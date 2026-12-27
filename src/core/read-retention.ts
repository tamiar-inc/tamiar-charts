import type { Interval } from './read-presets.ts'
import { readInterval } from './read-presets.ts'
import {
  createReader,
  type FrameOptions,
  type Props,
  type Read,
  type Reference,
  show,
  type Value,
} from './read.ts'
import type { XValue } from './x.ts'

/** People who started together. */
export type Cohort = {
  name: string
  /** How many they are; null while it is not known. */
  size: Value
  /** How many of them came back, per x; missing where the period has not begun. */
  values: Value[]
  /** How many of these values are of periods that have not ended. */
  incomplete?: number
}

export type RetentionOptions = {
  frame: FrameOptions
  interval: Interval
  /** Periods after the start. */
  x: number[]
  cohorts: Cohort[]
  xLabel?: string
  yLabel?: string
  legend?: boolean
  colors: Record<string, XValue>
  references: Reference[]
}

const PEOPLE = 'Give how many people of the cohort came back, not a share.'

export function readRetention(props: Props, loading = false): Read<RetentionOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read
  const given = read.places('x')
  given.forEach((value, index) => {
    const before = given[index - 1] ?? -1
    if (typeof value === 'number' && Number.isInteger(value) && value > Number(before)) return
    report(
      `x[${index}]`,
      `x[${index}] is ${show(value)}`,
      'Use whole numbers of periods after the start that ascend, e.g. 0, 1, 2.',
    )
  })
  const names = new Set<string>()
  const cohorts = read
    .items(props.series, 'series', '{name, size, values}')
    .map((found): Cohort => {
      const { item, path } = found
      const name = read.name(found, 'name', names, 'Give the start of the cohort, e.g. a date.')
      names.add(name)
      const fix = 'Give the number of people in the cohort, 0 or more.'
      const size = read.amount(found, 'size', fix, { min: 0 })
      const values = read.values(item.values, `${path}.values`)
      values.forEach((value, index) => {
        const isCount = value === null || (value >= 0 && (size === null || value <= size))
        if (isCount) return
        report(
          `${path}.values[${index}]`,
          `${path}.values[${index}] is ${value}, but the cohort has ${size} people`,
          PEOPLE,
        )
      })
      const known = values.filter((value) => value !== null)
      const areShares =
        known.some((value) => value % 1 !== 0) && known.every((value) => value >= 0 && value <= 1)
      if (areShares && size !== null && size > 1) {
        // While they arrive, a larger one may still come.
        reportMissing(
          `${path}.values`,
          `${path}.values has only values up to 1, but the cohort has ${size} people`,
          PEOPLE,
        )
      }
      if (values.length > given.length) {
        reportMissing(
          `${path}.values`,
          `${path}.values has ${values.length} values but x has ${given.length}`,
          'Give at most one value per x.',
        )
      }
      const incomplete =
        item.incomplete == null ? undefined : read.count(item.incomplete, `${path}.incomplete`)
      return { name, size, values, incomplete }
    })
  return {
    options: {
      frame: read.frame(),
      interval: readInterval(props, report),
      x: given.map(Number),
      cohorts,
      xLabel: read.text('xLabel'),
      yLabel: read.text('yLabel'),
      legend: read.flag(props.legend, 'legend'),
      colors: read.colors(),
      references: read.references(),
    },
    issues: read.issues,
  }
}
