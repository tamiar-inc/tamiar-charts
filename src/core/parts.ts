import { sum } from 'd3-array'
import { assignColors, type Paletted } from './color.ts'
import type { TableData, TooltipContent } from './describe.ts'
import { createFormatter, type Formatter, formatShare } from './format.ts'
import { colors } from './marks.ts'
import type { Part, PartsOptions } from './read-parts.ts'
import type { ChartText } from './text.ts'

export type PartData = Paletted & {
  label: string
  value: number
  /** Null when the whole is not known. */
  share: string | null
}

export type PartsModel = {
  options: PartsOptions
  /** Also what is left of the total, as the last one. */
  parts: PartData[]
  /** What the parts are part of; null when they overlap and nobody says. */
  whole: number | null
  /** Whether the whole is all there will be, so that shares of it are true. */
  isKnown: boolean
  format: Formatter
  notes: string[]
}

export function createPartsModel(
  options: PartsOptions,
  locale: string,
  text: ChartText,
  loading = false,
): PartsModel {
  const { additive, total } = options
  const listed = sum(options.parts, ({ value }) => value)
  const whole = total ?? (additive ? listed : null)
  // Of a sum that still grows, no share is known yet.
  const isKnown = !!whole && (total !== null || !loading)
  const share = (value: number) => (isKnown ? formatShare(value, whole, locale) : null)

  const isOwn = ({ label, other }: Part) => !other || Object.hasOwn(options.colors, label)
  const own = options.parts.filter(isOwn).map(({ label }) => label)
  const palette = new Map(
    assignColors(own, options.colors).map((paletted, index) => [own[index]!, paletted]),
  )
  const gray = { color: 'var(--tc-c-other)', slot: Infinity }
  const parts = options.parts.map(({ label, value }): PartData => ({
    label,
    value,
    share: share(value),
    ...(palette.get(label) ?? gray),
  }))
  const rest = additive && whole ? whole - listed : 0
  // Not what sums of decimals are off by.
  if (rest > (whole ?? 0) * 1e-9) {
    parts.push({ label: text.rest, value: rest, share: share(rest), ...gray, color: colors.rule })
  }
  return {
    options,
    parts,
    whole,
    isKnown,
    format: createFormatter(options.format, locale),
    notes: additive ? [] : [text.overlapping],
  }
}

export function describePart({ parts, format }: PartsModel, index: number): TooltipContent | null {
  const part = parts[index]
  if (!part) return null
  const { label, value, share, color, slot } = part
  return {
    title: '',
    rows: [
      {
        swatch: { kind: 'fill', color, slot },
        name: label,
        value: format.full(value),
        ...(share && { change: share }),
      },
    ],
  }
}

const MAX_NAMED = 5

/** The first few values as a sentence. */
export function listValues(
  items: { label: string; value: string; share?: string | null }[],
  text: ChartText,
): string {
  const named = items
    .slice(0, MAX_NAMED)
    .map(({ label, value, share }) => `${label} ${value}${share ? ` (${share})` : ''}`)
  if (items.length > MAX_NAMED) named.push(text.more(items.length - MAX_NAMED))
  return named.join(', ')
}

export const summarizeParts = ({ parts, format }: PartsModel, text: ChartText): string =>
  listValues(
    parts.map((part) => ({ ...part, value: format.full(part.value) })),
    text,
  )

export function tabulateParts({ parts, format, isKnown }: PartsModel, text: ChartText): TableData {
  return {
    columns: ['', text.value, ...(isKnown ? [text.share] : [])],
    rows: parts.map(({ label, value, share }) => [
      label,
      format.full(value),
      ...(isKnown ? [share ?? ''] : []),
    ]),
  }
}
