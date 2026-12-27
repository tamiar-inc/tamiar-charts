import { createFormatter, type Formatter, formatShare } from '../core/format.ts'
import { listValues } from '../core/parts.ts'
import { readFunnel } from '../core/read-parts.ts'
import type { Direction } from '../core/direction.ts'
import type { FunnelSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { drawColumns } from './columns.ts'
import type { PartSelection } from './parts-kind.ts'
import { type ChartModel, type Kind, plotted, type SelectExtras } from './plotted-chart.ts'
import { drawRows, type Row, rowsHeight } from './rows.ts'

export type FunnelChartProps = Omit<FunnelSpec, 'type'> & SelectExtras<PartSelection>

type Step = {
  label: string
  value: number
  /** Of the first step and of the one before; null when nobody was there. */
  ofFirst: string | null
  ofPrevious: string | null
  /** Who was at the step before; the first step has none. */
  previous: number | null
}

type FunnelModel = ChartModel<PartSelection> & {
  steps: Step[]
  format: Formatter
  direction: Direction
}

export const funnel: Kind<FunnelModel, PartSelection> = {
  type: 'funnel',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readFunnel(spec, loading)
    const format = createFormatter(options.format, locale)
    const share = (value: number, whole: number | undefined) =>
      whole ? formatShare(value, whole, locale) : null
    const steps = options.steps.map(({ label, value }, index): Step => {
      const previous = options.steps[index - 1]?.value ?? null
      return {
        label,
        value,
        previous,
        ofFirst: share(value, options.steps[0]?.value),
        ofPrevious: share(value, previous ?? undefined),
      }
    })
    const cell = (value: string | null) => value ?? '–'
    const model: FunnelModel = {
      steps,
      format,
      direction: options.direction,
      frame: options.frame,
      empty: steps.length === 0,
      height: options.direction === 'down' ? rowsHeight(steps.length) : undefined,
      legend: [],
      showLegend: false,
      notes: [],
      summary: listValues(
        steps.map(({ label, value, ofFirst }) => ({
          label,
          value: format.full(value),
          share: ofFirst,
        })),
        text,
      ),
      table: () => ({
        columns: ['', text.value, text.ofFirstStep, text.ofPreviousStep, text.lost],
        rows: steps.map(({ label, value, previous, ofFirst, ofPrevious }) => [
          label,
          format.full(value),
          cell(ofFirst),
          cell(ofPrevious),
          previous === null ? '–' : format.full(previous - value),
        ]),
      }),
      describe({ index }) {
        const step = steps[index]
        if (!step) return null
        const { label, value, previous, ofFirst, ofPrevious } = step
        return {
          title: label,
          rows: [
            { name: text.value, value: format.full(value) },
            ...(previous === null
              ? []
              : [
                  { name: text.ofFirstStep, value: cell(ofFirst) },
                  { name: text.ofPreviousStep, value: cell(ofPrevious) },
                  { name: text.lost, value: format.full(previous - value) },
                ]),
          ],
        }
      },
      select({ index }) {
        const { label, value } = steps[index]!
        return { label, value }
      },
    }
    return { model, issues }
  },
  /** Who is lost at a step is the paler end of its bar. */
  layout({ steps, format, direction }, size, measure) {
    const isDown = direction === 'down'
    const rows = steps.map(({ label, value, previous, ofFirst }, index): Row => ({
      label: isDown ? `${index + 1}. ${label}` : label,
      value,
      color: 'var(--tc-c1)',
      text: [format.short(value), ...(ofFirst ? [ofFirst] : [])],
      ...(previous !== null && { until: previous }),
    }))
    const draw = isDown ? drawRows : drawColumns
    return draw(rows, steps[0]!.value, size, measure)
  },
}

export const FunnelChart: ChartComponent<FunnelChartProps> = /* @__PURE__ */ plotted(funnel)
