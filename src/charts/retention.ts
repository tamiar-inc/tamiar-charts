import type { TableData } from '../core/describe.ts'
import { createFormatter, createXFormatter, formatShare } from '../core/format.ts'
import type { Cohort, RetentionOptions } from '../core/read-retention.ts'
import type { Selection } from './series-kind.tsx'
import type { Context } from './plotted-chart.tsx'

/** What the matrix and the curve say about cohorts. */
export function describeCohorts(options: RetentionOptions, { locale, text }: Context) {
  const { cohorts, x, interval } = options
  const count = createFormatter('number', locale).full
  const nameOf = createXFormatter(
    cohorts.map(({ name }) => name),
    undefined,
    locale,
  )
  const sizeOf = ({ size }: Cohort) => (size === null ? '–' : count(size))
  const valueAt = ({ values }: Cohort, index: number) => values[index] ?? null
  const isIncomplete = ({ values, incomplete = 0 }: Cohort, index: number) =>
    (values[index] ?? null) !== null &&
    index > values.findLastIndex((value) => value !== null) - incomplete
  const share = (cohort: Cohort, index: number): string | null => {
    const value = valueAt(cohort, index)
    return value === null || !cohort.size ? null : formatShare(value, cohort.size, locale)
  }
  const period = (index: number) => text.period(interval, count(x[index]!))
  const people = (cohort: Cohort, index: number) =>
    text.ofPeople(count(valueAt(cohort, index) ?? 0), sizeOf(cohort))
  const suffix = (cohort: Cohort, index: number) =>
    isIncomplete(cohort, index) ? ` (${text.incomplete})` : ''

  return {
    sizeOf,
    nameOf,
    valueAt,
    isIncomplete,
    share,
    period,
    people,
    summary: cohorts
      .slice(0, 5)
      .map((cohort) => {
        const last = cohort.values.findLastIndex((value) => value !== null)
        const ends = [...new Set([0, last])].flatMap((index) => {
          const value = index < 0 || index >= x.length ? null : share(cohort, index)
          return value === null ? [] : [`${period(index)} ${value}`]
        })
        return `${nameOf(cohort.name)} (${sizeOf(cohort)}): ${ends.join(', ') || text.noData}`
      })
      .join('. '),
    table: (): TableData => ({
      columns: [text.cohort, text.people, ...x.map((_, index) => period(index))],
      rows: cohorts.map((cohort) => [
        nameOf(cohort.name),
        sizeOf(cohort),
        ...x.map((_, index) => {
          const value = valueAt(cohort, index)
          if (value === null) return '–'
          const part = share(cohort, index)
          return `${part ?? count(value)}${part ? ` · ${count(value)}` : ''}${suffix(cohort, index)}`
        }),
      ]),
    }),
  }
}

/** People who came back, as in the spec. */
export const selectPeople = (
  { x, cohorts }: RetentionOptions,
  index: number,
  series: number,
): Selection => ({
  x: x[index]!,
  series: cohorts[series]!.name,
  value: cohorts[series]!.values[index] ?? null,
})
