import {
  createPartsModel,
  describePart,
  type PartsModel,
  summarizeParts,
  tabulateParts,
} from '../core/parts.ts'
import { readParts } from '../core/read-parts.ts'
import type { ChartType } from '../schema/specs.ts'
import type { ChartModel, Kind, SelectExtras } from './plotted-chart.tsx'
import { drawRows, rowsHeight } from './rows.tsx'

export type PartSelection = { label: string; value: number }
export type PartExtras = SelectExtras<PartSelection>
export type PartsChartModel = ChartModel<PartSelection> & { data: PartsModel }
export type PartsKind = Kind<PartsChartModel, PartSelection>

type Whole = {
  type: ChartType
  height?: number | undefined
  /** Whether the legend is there from the start; else a drawing can ask for it. */
  hasLegend: (data: PartsModel) => boolean
  /** Draws the parts of one whole. */
  layout: PartsKind['layout']
}

/** Parts that overlap do not make a whole: every type shows them side by side instead. */
export function partsKind({ type, height, hasLegend, layout }: Whole): PartsKind {
  return {
    type,
    height,
    read(spec, { locale, text, loading }) {
      const { options, issues } = readParts(spec, loading)
      const data = createPartsModel(options, locale, text, loading)
      const { parts } = data
      const isWhole = options.additive
      const model: PartsChartModel = {
        data,
        frame: options.frame,
        empty: options.parts.length === 0,
        height: isWhole ? undefined : rowsHeight(parts.length),
        legend: parts.map(({ label, color, slot }) => ({
          name: label,
          swatch: { kind: 'fill', color, slot },
        })),
        showLegend: options.legend ?? (isWhole && hasLegend(data) ? true : undefined),
        notes: data.notes,
        summary: summarizeParts(data, text),
        table: () => tabulateParts(data, text),
        describe: ({ index }) => describePart(data, index),
        select({ index }) {
          const { label, value } = parts[index]!
          return { label, value }
        },
      }
      return { model, issues }
    },
    layout(model, size, measure, context) {
      const { options, parts, whole, format } = model.data
      if (options.additive) return layout(model, size, measure, context)
      const rows = parts.map(({ label, value, share, color }) => ({
        label,
        value,
        color,
        text: share ? `${format.short(value)} · ${share}` : format.short(value),
      }))
      return drawRows(rows, whole, size, measure)
    },
  }
}
