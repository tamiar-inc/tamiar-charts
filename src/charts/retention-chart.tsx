import type { ReactElement } from 'react'
import { createFormatter, createLabelFormatter } from '../core/format.ts'
import { barSlots, inOrder } from '../core/layout.ts'
import { colors } from '../core/marks.ts'
import { readRetention, type RetentionOptions } from '../core/read-retention.ts'
import { createShades, type Shades } from '../core/shades.ts'
import { categoryTicks } from '../core/ticks.ts'
import { resolveX } from '../core/x.ts'
import type { RetentionSpec } from '../schema/specs.ts'
import { type Cell, cellsHeight, drawCells, MAX_NAME } from './cells.tsx'
import { type ChartModel, GROWING_HEIGHT, type Kind, PlottedChart } from './plotted-chart.tsx'
import { describeCohorts, selectPeople } from './retention.ts'
import type { Selection, SeriesExtras } from './series-kind.tsx'

export type RetentionChartProps = Omit<RetentionSpec, 'type'> & SeriesExtras

type RetentionModel = ChartModel<Selection> & {
  options: RetentionOptions
  cohorts: ReturnType<typeof describeCohorts>
  shades: Shades
}

/** A period in which nobody is said to have started leaves its row empty. */
const cohortSlots = ({ cohorts }: RetentionOptions) =>
  barSlots(
    inOrder(
      resolveX(
        'retention',
        cohorts.map(({ name }) => name),
      ),
    ),
  )

/** A row per cohort, a column per period. */
export const retention: Kind<RetentionModel, Selection> = {
  type: 'retention',
  height: GROWING_HEIGHT,
  read(spec, context) {
    const { locale, text, loading } = context
    const { options, issues } = readRetention(spec, loading)
    const { x } = options
    const cohorts = describeCohorts(options, context)
    // Everybody is there in the period they start in, so it says nothing about coming back.
    const shares = options.cohorts.flatMap(({ size, values }) =>
      values.flatMap((value, index) =>
        value === null || !size || (x[index] ?? 0) === 0 ? [] : [value / size],
      ),
    )
    const shades = createShades([0, ...shares], createFormatter('percent', locale))
    const isUnfinished = options.cohorts.some(({ incomplete = 0 }) => incomplete > 0)
    const model: RetentionModel = {
      options,
      cohorts,
      shades,
      frame: options.frame,
      empty:
        !options.cohorts.some(({ values }) => values.some((value) => value !== null)) &&
        !(loading && x.length > 0 && options.cohorts.length > 0),
      height: cellsHeight(cohortSlots(options).count),
      legend: isUnfinished
        ? [
            {
              name: text.incomplete,
              swatch: { kind: 'incomplete', color: 'currentColor', slot: 1 },
              passive: true,
            },
          ]
        : [],
      showLegend: options.legend ?? isUnfinished,
      scale: options.legend === false || shares.length === 0 ? undefined : shades,
      notes: [],
      summary: cohorts.summary,
      table: cohorts.table,
      describe({ index, series }) {
        const cohort = options.cohorts[series]
        if (!cohort || index >= x.length) return null
        const share = cohorts.share(cohort, index)
        const isKnown = cohorts.valueAt(cohort, index) !== null
        return {
          title: `${cohorts.nameOf(cohort.name)}, ${cohorts.period(index)}`,
          ...(cohorts.isIncomplete(cohort, index) && { note: text.incomplete }),
          rows: [
            ...(share === null ? [] : [{ name: text.cameBack, value: share }]),
            {
              name: text.people,
              value: isKnown ? cohorts.people(cohort, index) : text.noData,
            },
          ],
        }
      },
      select: ({ index, series }) => selectPeople(options, index, series),
    }
    return { model, issues }
  },

  layout({ options, cohorts, shades }, size, measure, { locale, text }) {
    const { x, interval } = options
    const cellAt = (order: number, index: number): Cell => {
      const cohort = options.cohorts[order]!
      const value = cohorts.valueAt(cohort, index)
      const share = cohorts.share(cohort, index)
      if (value === null || share === null) return null
      return {
        style: x[index] === 0 ? { fill: colors.rule } : shades.of(value / cohort.size!),
        dashed: cohorts.isIncomplete(cohort, index),
        label: share,
      }
    }
    const nameOf = createLabelFormatter(
      options.cohorts.map(({ name }) => name),
      locale,
    )
    const names = options.cohorts.map(({ name }) => nameOf(name))
    const sized = options.cohorts.map(
      (cohort, order) => `${names[order]} · ${cohorts.sizeOf(cohort)}`,
    )
    const isRoomy = sized.every((name) => measure(name) <= size.width * MAX_NAME)
    return drawCells(
      {
        rows: { ...cohortSlots(options), names: isRoomy ? sized : names },
        columns: { slots: x.map((_, index) => index), count: x.length },
        cells: options.cohorts.map((_, order) => x.map((_, index) => cellAt(order, index))),
        xLabel: options.xLabel ?? text.periodsAfter[interval],
        yLabel: options.yLabel ?? (isRoomy ? `${text.cohort} · ${text.people}` : text.cohort),
        ticks: (along, slot, length) => categoryTicks(along, x.map(String), slot, length, measure),
      },
      size,
      measure,
    )
  },
}

export const RetentionChart = (props: RetentionChartProps): ReactElement => (
  <PlottedChart kind={retention} props={props} />
)
