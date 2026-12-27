import { max, sum } from 'd3-array'
import type { ValueFormat } from './format.ts'
import {
  createReader,
  type FrameOptions,
  type Props,
  type Read,
  readDirection,
  type Reader,
  show,
} from './read.ts'
import type { Direction } from './direction.ts'
import type { XValue } from './x.ts'

export type Part = {
  label: string
  value: number
  /** Collects what is not listed on its own. */
  other: boolean
}

export type PartsOptions = {
  frame: FrameOptions
  format: ValueFormat
  parts: Part[]
  /** The whole, if it is not the sum of the parts. */
  total: number | null
  /** Whether nothing is counted in two parts. */
  additive: boolean
  legend?: boolean
  colors: Record<string, XValue>
}

/** Sums of decimals are a little off. */
const EXACT = 1 + 1e-9

/** The items of parts and steps that have a value. */
function readLabeled(read: Reader, key: 'parts' | 'steps', min = 0): Part[] {
  const labels = new Set<string>()
  const { items, name, amount, flag, props } = read
  return items(props[key], key, '{label, value}').flatMap((found): Part[] => {
    const { item, path } = found
    const label = name(found, 'label', labels, 'Give every item a label, as a string.')
    labels.add(label)
    const other = flag(item.other, `${path}.other`) === true
    const fix =
      min === 0
        ? 'Give a number, 0 or more, without quotes, or leave the item out.'
        : 'Give a number, or leave the item out.'
    const value = amount(found, 'value', fix, { min })
    return value === null ? [] : [{ label, value, other }]
  })
}

export function readParts(props: Props, loading = false): Read<PartsOptions> {
  const read = createReader(props, loading)
  const { report, issues } = read
  const parts = readLabeled(read, 'parts')
  const total = read.number(props.total, 'total', 'Use the number that all parts are part of.')
  const additive = read.flag(props.additive, 'additive') !== false
  const listed = additive
    ? sum(parts, ({ value }) => value)
    : (max(parts, ({ value }) => value) ?? 0)
  if (total !== null && listed > total * EXACT) {
    report(
      'total',
      additive
        ? `The parts add up to ${listed}, but total is ${total}`
        : `A part is ${listed}, but total is ${total}`,
      additive
        ? 'Correct total or leave it out. If something is in several parts, set additive to false.'
        : 'Use the number that all parts are part of, or leave total out.',
    )
  }
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      parts,
      total,
      additive,
      legend: read.flag(props.legend, 'legend'),
      colors: read.colors(),
    },
    issues,
  }
}

export type FunnelOptions = {
  frame: FrameOptions
  format: ValueFormat
  direction: Direction
  steps: Part[]
}

export function readFunnel(props: Props, loading = false): Read<FunnelOptions> {
  const read = createReader(props, loading)
  const steps = readLabeled(read, 'steps')
  steps.forEach(({ value }, index) => {
    const before = steps[index - 1]?.value ?? Infinity
    if (value <= before) return
    read.report(
      `steps[${index}].value`,
      `steps[${index}].value is ${value}, more than the ${before} of the step before`,
      'Count only who did all steps before it, or use a bar chart.',
    )
  })
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      direction: readDirection(read, 'right'),
      steps,
    },
    issues: read.issues,
  }
}

const codeFix =
  'Use ISO 3166-1 alpha-2 codes, e.g. TW, or set other to true if it is not one country.'

/** Parts whose labels are countries. */
export function readRegions(
  props: Props,
  loading = false,
): Read<Omit<PartsOptions, 'total' | 'additive' | 'colors'>> {
  const read = createReader(props, loading)
  const parts = readLabeled(read, 'parts', -Infinity)
  read.items(props.parts, 'parts', '{label, value}').forEach(({ item, path, isLast }) => {
    const { label, other } = item
    if (typeof label !== 'string' || label === '' || other === true) return
    if (/^[A-Z]{2}$/.test(label) && label !== 'UK') return
    // The rest of a code, or that it is none, may still come.
    const how = isLast ? read.reportMissing : read.report
    how(`${path}.label`, `${path}.label is ${show(label)}`, label === 'UK' ? 'Use GB.' : codeFix)
  })
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      parts: parts.filter(({ label, other }) => other || /^[A-Z]{2}$/.test(label)),
      legend: read.flag(props.legend, 'legend'),
    },
    issues: read.issues,
  }
}
