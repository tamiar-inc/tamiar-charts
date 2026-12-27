import { type Report } from './issue.ts'
import { checkReferences, createReader, type Props, type Read, type Value } from './read.ts'
import { inRange, type PlaneOptions } from './read-points.ts'
import { type ResolvedX, resolveX } from './x.ts'

export type Box = {
  label: string
  min: number
  q1: number
  median: number
  q3: number
  max: number
  mean: Value
  count: Value
  outliers: number[]
}

export type BoxOptions = PlaneOptions & {
  boxes: Box[]
  resolved: ResolvedX
  incomplete: number
}

const quantiles = ['min', 'q1', 'median', 'q3', 'max'] as const

export function readBoxes(props: Props, loading = false): Read<BoxOptions> {
  const read = createReader(props, loading)
  const { report, reportMissing } = read
  const labels = new Set<string>()
  const given = read
    .items(props.boxes, 'boxes', '{label, min, q1, median, q3, max}')
    .flatMap((found): Box[] => {
      const { item, path } = found
      const label = read.name(found, 'label', labels, 'Give every box a label, as a string.')
      labels.add(label)
      const values = quantiles.map((key) =>
        read.amount(
          found,
          key,
          'Give min, q1, median, q3 and max as numbers, or leave the box out.',
        ),
      )
      const optional = (key: string) =>
        read.number(item[key], `${path}.${key}`, `Give a finite number, or leave ${key} out.`)
      const mean = optional('mean')
      const count = optional('count')
      const outliers = read
        .values(item.outliers, `${path}.outliers`)
        .filter((value) => value !== null)
      if (!values.every((value) => value !== null)) return []
      const [min, q1, median, q3, max] = values as [number, number, number, number, number]
      const box = { label, min, q1, median, q3, max, mean, count, outliers }
      checkBox(box, path, report)
      return [box]
    })

  // Dates are put in order, as in the series charts.
  const labelsOf = (list: Box[]) => list.map(({ label }) => label)
  const { kind, at } = resolveX('boxplot', labelsOf(given))
  const order = given.map((_, index) => index)
  if (kind === 'time') order.sort((a, b) => at[a]! - at[b]!)
  const boxes = order.map((index) => given[index]!)
  const resolved = resolveX('boxplot', labelsOf(boxes))
  const options: BoxOptions = {
    frame: read.frame(),
    format: read.format('format') ?? 'number',
    xLabel: read.text('xLabel'),
    yLabel: read.text('yLabel'),
    references: read.references(),
    incomplete: read.count(props.incomplete, 'incomplete'),
    boxes,
    resolved,
  }
  checkReferences(
    options.references,
    { ...resolved, isEmpty: boxes.length === 0, isOrdered: resolved.kind !== 'category' },
    reportMissing,
  )
  return { options, issues: read.issues }
}

function checkBox(box: Box, path: string, report: Report): void {
  const { min, max, outliers } = box
  quantiles.forEach((key, index) => {
    const before = quantiles[index - 1]
    if (!before || box[key] >= box[before]) return
    report(
      `${path}.${key}`,
      `${path}.${key} is ${box[key]}, less than ${before}`,
      'They have to ascend: min, q1, median, q3, max.',
    )
  })
  const inside = outliers.findIndex((value) => value >= min && value <= max)
  if (inside < 0) return
  report(
    `${path}.outliers[${inside}]`,
    `The outlier ${outliers[inside]} lies between min and max`,
    'min and max are the ends of the whiskers: give the lowest and highest value that are not outliers.',
  )
}

export type Bin = { from: number; to: number; count: number }

export type BinsOptions = PlaneOptions & { bins: Bin[] }

export function readBins(props: Props, loading = false): Read<BinsOptions> {
  const read = createReader(props, loading)
  const { report } = read
  const fix = 'Give a finite number.'
  const bins = read
    .items(props.bins, 'bins', '{from, to, count}')
    .flatMap((found): (Bin & { path: string })[] => {
      const from = read.amount(found, 'from', fix)
      const to = read.amount(found, 'to', fix)
      const count = read.amount(found, 'count', 'Give a number, 0 or more.', { min: 0 })
      return from === null || to === null || count === null
        ? []
        : [{ from, to, count, path: found.path }]
    })
    .sort((a, b) => a.from - b.from)
  bins.forEach(({ from, to, path }, index) => {
    if (to <= from)
      report(`${path}.to`, `${path} goes from ${from} to ${to}`, 'to has to be more than from.')
    const before = bins[index - 1]
    if (!before || from >= before.to) return
    report(
      `${path}.from`,
      `${path} starts at ${from}, inside the one from ${before.from} to ${before.to}`,
      'Give bins that do not overlap.',
    )
  })
  const options: BinsOptions = {
    frame: read.frame(),
    format: read.format('format') ?? 'number',
    xFormat: read.xFormat(),
    xLabel: read.text('xLabel'),
    yLabel: read.text('yLabel'),
    references: read.references(),
    bins: bins.map(({ from, to, count }) => ({ from, to, count })),
  }
  const range =
    bins.length > 0
      ? ([bins[0]!.from, bins.at(-1)!.to] as [number, number])
      : ([undefined, undefined] as [undefined, undefined])
  checkReferences(options.references, inRange(range), read.reportMissing)
  return { options, issues: read.issues }
}
