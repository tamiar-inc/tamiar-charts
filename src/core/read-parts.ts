import { sum } from 'd3-array'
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
  legend?: boolean
  colors: Record<string, XValue>
}

/** Sums of decimals are a little off. */
const EXACT = 1 + 1e-9

/** The items of parts and steps that have a value. */
function readLabeled(read: Reader, key: 'parts' | 'steps' | 'unmapped', min = 0): Part[] {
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
  const listed = sum(parts, ({ value }) => value)
  if (total !== null && listed > total * EXACT) {
    report(
      'total',
      `The parts add up to ${listed}, but total is ${total}`,
      'Correct total or leave it out. If something is in several parts, use a bar chart.',
    )
  }
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      parts,
      total,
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

export type Country = {
  /** ISO 3166-1 alpha-2. */
  code: string
  value: number
}

export type CountriesOptions = {
  frame: FrameOptions
  format: ValueFormat
  countries: Country[]
  /** Values that are not of one country. */
  unmapped: Part[]
  legend?: boolean
}

const codeFix =
  'Use an ISO 3166-1 alpha-2 code, e.g. TW. What is not one country belongs in unmapped.'

export function readCountries(props: Props, loading = false): Read<CountriesOptions> {
  const read = createReader(props, loading)
  const codes = new Set<string>()
  const countries = read
    .items(props.countries, 'countries', '{code, value}')
    .flatMap((found): Country[] => {
      const { path, isLast } = found
      const code = read.name(found, 'code', codes, codeFix)
      codes.add(code)
      const isCode = /^[A-Z]{2}$/.test(code) && code !== 'UK'
      if (code && !isCode) {
        // The rest of a code may still come.
        const how = isLast ? read.reportMissing : read.report
        how(`${path}.code`, `${path}.code is ${show(code)}`, code === 'UK' ? 'Use GB.' : codeFix)
      }
      const value = read.amount(found, 'value', 'Give a number, or leave the country out.')
      return isCode && value !== null ? [{ code, value }] : []
    })
  return {
    options: {
      frame: read.frame(),
      format: read.format('format') ?? 'number',
      countries,
      unmapped: readLabeled(read, 'unmapped', -Infinity),
      legend: read.flag(props.legend, 'legend'),
    },
    issues: read.issues,
  }
}
