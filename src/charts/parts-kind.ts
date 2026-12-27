import {
  createPartsModel,
  describePart,
  type PartsModel,
  summarizeParts,
  tabulateParts,
} from '../core/parts.ts'
import { readParts } from '../core/read-parts.ts'
import type { ChartType } from '../schema/specs.ts'
import type { ChartModel, Kind, SelectExtras } from './plotted-chart.ts'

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

export function partsKind({ type, height, hasLegend, layout }: Whole): PartsKind {
  return {
    type,
    height,
    read(spec, { locale, text, loading }) {
      const { options, issues } = readParts(spec, loading)
      const data = createPartsModel(options, locale, text, loading)
      const { parts } = data
      const model: PartsChartModel = {
        data,
        frame: options.frame,
        empty: options.parts.length === 0,
        legend: parts.map(({ label, color, slot }) => ({
          name: label,
          swatch: { kind: 'fill', color, slot },
        })),
        showLegend: options.legend ?? (hasLegend(data) ? true : undefined),
        notes: [],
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
    layout,
  }
}
