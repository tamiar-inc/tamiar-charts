import { type Report, reporter } from './issue.ts'
import {
  type Props,
  type Read,
  readSeries,
  type SeriesInput,
  type SeriesOptions,
  show,
} from './read.ts'

/*
 * Types that are one of the others, for data of one meaning.
 */

export const intervals = ['day', 'week', 'month'] as const
export type Interval = (typeof intervals)[number]

/** The length of the periods that are counted. */
export function readInterval({ interval = 'day' }: Props, report: Report): Interval {
  const known = intervals.find((name) => name === interval)
  if (!known && interval !== null) {
    report('interval', `interval is ${show(interval)}`, 'Use day, week or month.')
  }
  return known ?? 'day'
}

/** Reports values that cannot be a number of people. */
export function checkCounts(series: SeriesInput[], report: Report): void {
  series.forEach(({ values, previous = [] }, order) => {
    for (const [key, list] of Object.entries({ values, previous })) {
      const index = list.findIndex((value) => value !== null && value < 0)
      if (index < 0) continue
      const path = `series[${order}].${key}[${index}]`
      report(path, `${path} is ${list[index]}`, 'Give a number of people, 0 or more.')
    }
  })
}

/** From the axis outwards; dormant people are the only ones below it. */
export const lifecycleStages = ['returning', 'new', 'resurrecting', 'dormant'] as const
export type LifecycleStage = (typeof lifecycleStages)[number]

const stageColors: Record<LifecycleStage, number> = {
  returning: 1,
  new: 4,
  resurrecting: 6,
  dormant: 2,
}

export function readLifecycle(props: Props, loading = false): Read<SeriesOptions> {
  const { options, issues } = readSeries('bar', { ...props, stacked: true }, loading)
  const report = reporter(issues)
  options.series.forEach(({ name }, order) => {
    // Half a name may still grow.
    const isKnown = (stage: string) => (loading ? stage.startsWith(name) : stage === name)
    if (!name || lifecycleStages.some(isKnown)) return
    const path = `series[${order}].name`
    report(path, `${path} is ${show(name)}`, `Use ${lifecycleStages.join(', ')}.`)
  })
  checkCounts(options.series, report)
  const series = lifecycleStages.flatMap((stage) =>
    options.series
      .filter(({ name }) => name === stage)
      .map((item) => ({ ...item, below: stage === 'dormant' })),
  )
  return { options: { ...options, series, colors: stageColors }, issues }
}

export type StickinessOptions = SeriesOptions & { interval: Interval }

export function readStickiness(props: Props, loading = false): Read<StickinessOptions> {
  const { options, issues } = readSeries('bar', props, loading)
  const report = reporter(issues)
  const interval = readInterval(props, report)
  checkCounts(options.series, report)
  options.x.forEach((value, index) => {
    if (value === index + 1) return
    report(
      `x[${index}]`,
      `x[${index}] is ${show(value)}`,
      `Use ${index + 1}: x counts the active ${interval}s from 1 up. Where nobody has as many, the value is 0.`,
    )
  })
  return { options: { ...options, interval }, issues }
}
