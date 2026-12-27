import type { Interval, LifecycleStage } from './read-presets.ts'
import type { ChartType } from '../schema/specs.ts'

/** Every word the charts say on their own. A host replaces them to translate. */
export type ChartText = {
  loading: string
  empty: string
  error: string
  noData: string
  previous: string
  incomplete: string
  total: string
  showTable: string
  showChart: string
  low: string
  high: string
  /** Unit of a change between two percentages. */
  points: string
  help: string
  types: Record<ChartType, string>
  /** How a person takes part in a period. */
  stages: Record<LifecycleStage, string>
  /** What stickiness counts. */
  activePeriods: Record<Interval, string>
  value: string
  share: string
  /** The part of a total that no listed part has. */
  rest: string
  overlapping: string
  allZero: string
  ofFirstStep: string
  ofPreviousStep: string
  /** Who was at the step before but not at this one. */
  lost: string
  more: (count: number) => string
  axisStart: (value: string) => string
  /** For an axis that ends below 0. */
  axisEnd: (value: string) => string
  partial: (name: string, count: number, expected: number) => string
  missingInTotal: string
  /** One sentence per series for screen readers. */
  summary: (series: {
    name: string
    first: string
    last: string
    low: string
    high: string
  }) => string
}

export const defaultText: ChartText = {
  loading: 'Loading',
  empty: 'No data',
  error: 'This chart cannot be drawn',
  noData: 'No data',
  previous: 'Previous period',
  incomplete: 'Incomplete',
  total: 'Total',
  showTable: 'Show as table',
  showChart: 'Show as chart',
  low: 'Low',
  high: 'High',
  points: 'pp',
  help: 'Use the arrow keys to read the values.',
  types: {
    line: 'Line chart',
    area: 'Area chart',
    bar: 'Bar chart',
    slope: 'Slope chart',
    number: 'Number',
    lifecycle: 'Lifecycle chart',
    stickiness: 'Stickiness chart',
    pie: 'Pie chart',
    donut: 'Donut chart',
    proportion: 'Proportion bar',
    funnel: 'Funnel',
  },
  stages: {
    new: 'New',
    returning: 'Returning',
    resurrecting: 'Resurrecting',
    dormant: 'Dormant',
  },
  activePeriods: { day: 'Active days', week: 'Active weeks', month: 'Active months' },
  value: 'Value',
  share: 'Share',
  rest: 'Not listed',
  overlapping: 'The parts overlap, so they do not add up to the total.',
  allZero: 'All values are 0.',
  ofFirstStep: 'Of the first step',
  ofPreviousStep: 'Of the step before',
  lost: 'Lost since the step before',
  more: (count) => `${count} more`,
  axisStart: (value) => `The axis starts at ${value}, not at 0.`,
  axisEnd: (value) => `The axis ends at ${value}, not at 0.`,
  partial: (name, count, expected) => `${name} has ${count} of ${expected} values.`,
  missingInTotal: 'Totals leave out missing values.',
  summary: ({ name, first, last, low, high }) =>
    `${name}: from ${first} to ${last}, low ${low}, high ${high}.`,
}
