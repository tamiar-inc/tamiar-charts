import type { LinkKind, Status } from './read-graph.ts'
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
  series: string
  value: string
  share: string
  people: string
  /** People who started in the same period. */
  cohort: string
  cameBack: string
  /** One period after the start, e.g. Day 3. */
  period: (interval: Interval, count: string) => string
  periodsAfter: Record<Interval, string>
  ofPeople: (count: string, all: string) => string
  /** The part of a total that no listed part has. */
  rest: string
  overlapping: string
  country: string
  notOnMap: (list: string) => string
  allZero: string
  ofFirstStep: string
  ofPreviousStep: string
  /** Who was at the step before but not at this one. */
  lost: string
  change: string
  description: string
  /** Of a column with more about what each metric counts. */
  sublabel: string
  status: string
  statuses: Record<Status, string>
  linkKinds: Record<LinkKind, string>
  /** What a metric is to another one. */
  linkTo: (kind: LinkKind, target: string) => string
  step: string
  /** Where people go from a node. */
  next: string
  stopped: string
  shareOf: (share: string, whole: string) => string
  /** Of all people in a series. */
  shareOfAll: (share: string) => string
  size: string
  /** For a number of points, by series. */
  pointCount: (count: string) => string
  areaMeans: (name: string) => string
  /** For points that do not say how large they are. */
  hollowMeans: (name: string) => string
  count: string
  mean: string
  quantiles: Record<'min' | 'q1' | 'median' | 'q3' | 'max', string>
  outliers: string
  /** For bins of different width: what a bar is as high as. */
  countPer: (width: string) => string
  more: (count: number) => string
  axisStart: (value: string) => string
  /** For an axis that ends below 0. */
  axisEnd: (value: string) => string
  partial: (name: string, count: number, expected: number) => string
  missingInTotal: string
  missingInBars: string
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
    map: 'World map',
    funnel: 'Funnel',
    scatter: 'Scatter chart',
    box: 'Box plot',
    histogram: 'Histogram',
    heatmap: 'Heatmap',
    retention: 'Retention',
    'retention-curve': 'Retention curve',
    path: 'Paths',
    journey: 'Journey',
    'metric-tree': 'Metric tree',
    tree: 'Tree',
    graph: 'Relation graph',
    table: 'Table',
  },
  stages: {
    new: 'New',
    returning: 'Returning',
    resurrecting: 'Resurrecting',
    dormant: 'Dormant',
  },
  activePeriods: { day: 'Active days', week: 'Active weeks', month: 'Active months' },
  series: 'Series',
  value: 'Value',
  share: 'Share',
  people: 'People',
  cohort: 'Start',
  cameBack: 'Came back',
  period: (interval, count) => `${{ day: 'Day', week: 'Week', month: 'Month' }[interval]} ${count}`,
  periodsAfter: {
    day: 'Days after the start',
    week: 'Weeks after the start',
    month: 'Months after the start',
  },
  ofPeople: (count, all) => `${count} of ${all}`,
  rest: 'Not listed',
  country: 'Country',
  notOnMap: (list) => `Not on the map: ${list}.`,
  overlapping: 'The parts overlap, so they do not add up to the total.',
  allZero: 'All values are 0.',
  ofFirstStep: 'Of the first step',
  ofPreviousStep: 'Of the step before',
  lost: 'Lost since the step before',
  change: 'Change',
  description: 'Description',
  sublabel: 'Detail',
  status: 'Status',
  statuses: { good: 'On track', warning: 'At risk', bad: 'Off track' },
  linkKinds: { component: 'Component', driver: 'Driver' },
  linkTo: (kind, target) => `${kind === 'component' ? 'Component' : 'Driver'} of ${target}`,
  step: 'Step',
  next: 'Next',
  stopped: 'Stopped here',
  shareOf: (share, whole) => `${share} of ${whole}`,
  shareOfAll: (share) => `${share} of all`,
  size: 'Size',
  pointCount: (count) => `${count} points`,
  areaMeans: (name) => `The area of a point is its ${name}.`,
  hollowMeans: (name) => `Of hollow points, the ${name} is not known.`,
  count: 'Count',
  mean: 'Mean',
  quantiles: {
    min: 'Lower whisker',
    q1: 'Lower quartile',
    median: 'Median',
    q3: 'Upper quartile',
    max: 'Upper whisker',
  },
  outliers: 'Outliers',
  countPer: (width) => `The bins differ in width, so the height is the count per ${width}.`,
  more: (count) => `${count} more`,
  axisStart: (value) => `The axis starts at ${value}, not at 0.`,
  axisEnd: (value) => `The axis ends at ${value}, not at 0.`,
  partial: (name, count, expected) => `${name} has ${count} of ${expected} values.`,
  missingInTotal: 'Totals leave out missing values.',
  missingInBars: 'The bars leave out missing values.',
  summary: ({ name, first, last, low, high }) =>
    `${name}: from ${first} to ${last}, low ${low}, high ${high}.`,
}
