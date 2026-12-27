import type { ChartProps, ChartSpec, ChartType } from '../src/index.ts'
import { funnelFlow, sankey } from './stories/flows.ts'
import { table } from './stories/tables.ts'
import { metricTree } from './stories/metric-trees.ts'
import { network, tree } from './stories/metrics.ts'
import { heatmap, retentionCurve, retentionHeatmap } from './stories/matrix.ts'
import { donut, funnel, map, pie, proportionBar } from './stories/parts.ts'
import { boxplot, histogram, scatter } from './stories/points.ts'
import { lifecycleBar } from './stories/presets.ts'
import { bell, DAY, days, months, random, START, type Story, wave } from './story.ts'

export type { Story } from './story.ts'

const plans = ['Free', 'Starter', 'Pro', 'Team', 'Business', 'Enterprise', 'Education', 'Partner']
const longNames = [
  'Checkout with saved payment method and one-click confirmation',
  'Checkout as guest without an account',
  'Checkout after an invitation from a colleague in the same organization',
]
const countries = ['Taiwan', 'Japan', 'United States', 'Germany', 'Brazil', 'France', 'Korea']

const manySeries = (count: number, points: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: plans[index] ?? `Segment ${index + 1}`,
    values: wave(points, 200 + index * 90, 60, 4, index + 1),
  }))

type SeriesTypes = 'line' | 'area' | 'bar' | 'slope'

/** The cases every type of the series family has to look right in. */
function common(type: SeriesTypes, x: (string | number)[]): Story[] {
  const n = x.length
  const base = {
    type,
    title: 'Active subscriptions',
    x,
    series: [
      { name: 'Pro', values: wave(n, 820, 140, 9) },
      { name: 'Starter', values: wave(n, 460, 90, 4, 2) },
    ],
    description: 'Paying customers at the end of each period',
    footnote: 'Source: billing',
  } as ChartSpec
  const with_ = (props: object) => ({ ...base, ...props }) as ChartProps
  return [
    { name: 'empty', chart: with_({ x: [], series: [] }) },
    { name: 'loading', chart: with_({ x: undefined, series: undefined, loading: true }) },
    { name: 'error', chart: with_({ error: 'The request timed out after 30 seconds.' }) },
    {
      name: 'invalid',
      chart: with_({
        series: [{ name: 'Pro', values: ['820', 12] }],
        format: 'usd',
        height: 'tall',
      }),
    },
    { name: 'streaming, early', chart: with_({}), streamed: 0.45 },
    { name: 'streaming, late', chart: with_({}), streamed: 0.8 },
    {
      name: 'long labels',
      chart: with_({
        title:
          'Conversion of every checkout variant that ran in the last quarter, by plan and device',
        series: longNames.map((name, index) => ({ name, values: wave(n, 300 + index * 90, 50) })),
        ...(type === 'bar' && {
          x: longNames,
          series: [{ name: 'Orders', values: [420, 310, 95] }],
        }),
      }),
    },
    { name: 'eight series', chart: with_({ series: manySeries(8, n), format: 'currency:USD' }) },
    { name: 'twenty series', chart: with_({ series: manySeries(20, n) }) },
    {
      name: 'negative',
      chart: with_({
        title: 'Net revenue change',
        format: 'currency:EUR',
        series: [
          { name: 'Pro', values: wave(n, 100, 900) },
          { name: 'Starter', values: wave(n, -200, 500, 0, 3) },
        ],
      }),
    },
    {
      name: 'huge',
      chart: with_({
        title: 'Events stored',
        series: [{ name: 'Events', values: wave(n, 4_200_000_000, 900_000_000, 90_000_000) }],
      }),
    },
    {
      name: 'tiny, percent',
      chart: with_({
        title: 'Refund rate',
        format: 'percent',
        series: [{ name: 'Refunds', values: wave(n, 40, 9).map((value) => value / 10_000) }],
      }),
    },
    {
      name: 'gaps',
      chart: with_({
        title: 'Outage in the middle',
        series: [
          {
            name: 'Pro',
            values: wave(n, 820, 140).map((value, index) =>
              index > n / 3 && index < n / 2 ? null : value,
            ),
          },
          { name: 'Starter', values: wave(n, 460, 90).map((value, i) => (i === 1 ? null : value)) },
        ],
      }),
    },
    { name: 'narrow', chart: with_({ format: 'currency:USD' }), width: 280 },
    {
      name: 'narrow, long labels',
      width: 280,
      chart: with_({
        series: longNames.map((name, index) => ({ name, values: wave(n, 300 + index * 90, 50) })),
        yLabel: 'Completed orders per thousand visitors of the shop',
        xLabel: 'Day of the first visit in the time zone of the shop',
        references: [
          { label: 'Goal agreed on for the first quarter of the year', value: 500 },
          { label: 'Minimum', value: 200 },
          { label: 'Release', x: x[1] },
        ],
        ...(type === 'bar' && {
          x: longNames,
          series: [{ name: 'Orders', values: [420, 310, 95] }],
          horizontal: true,
          references: undefined,
        }),
      }),
    },
    {
      name: 'narrow, one series',
      width: 280,
      chart: with_({ series: [{ name: 'Pro', values: wave(n, 82_000, 14_000) }] }),
    },
  ]
}

const line: Story[] = [
  {
    name: 'two series',
    chart: {
      type: 'line',
      title: 'Daily active users',
      description: 'Signed-in users per day',
      x: days(90),
      series: [
        { name: 'Web', values: wave(90, 5200, 700, 28) },
        { name: 'Mobile', values: wave(90, 3100, 500, 40, 2) },
      ],
    },
  },
  {
    name: 'only data',
    chart: {
      type: 'line',
      x: ['Mon', 'Tue', 'Wed', 'Thu'],
      series: [{ name: 'Visits', values: [12, 18, 9, 22] }],
    },
  },
  {
    name: 'comparison, incomplete, references',
    chart: {
      type: 'line',
      title: 'Monthly recurring revenue',
      format: 'currency:USD',
      x: months(12),
      series: [
        {
          name: 'Revenue',
          values: [
            31000, 32500, 34100, 33800, 36200, 38900, 40100, 41700, 41200, 44800, 47300, 21900,
          ],
          previous: [
            22000, 22900, 23500, 25100, 25900, 27200, 27800, 28100, 28900, 29700, 30100, 30500,
          ],
        },
      ],
      compareLabel: '2024',
      incomplete: 1,
      references: [
        { label: 'Goal', value: 50_000 },
        { label: 'New pricing', x: '2025-06' },
      ],
    },
  },
  {
    name: 'truncated axis',
    chart: {
      type: 'line',
      title: 'Uptime',
      format: 'percent',
      yLabel: 'Successful requests',
      xLabel: 'Week',
      x: days(20).filter((_, index) => index % 2 === 0),
      series: [
        {
          name: 'API',
          values: [0.991, 0.994, 0.9925, 0.997, 0.9962, 0.9981, 0.9903, 0.9954, 0.9971, 0.9988],
        },
      ],
    },
  },
  {
    name: 'truncated axis, milliseconds',
    chart: {
      type: 'line',
      title: 'Latency',
      format: 'duration',
      x: days(8),
      series: [
        { name: 'p50', values: [0.0102, 0.0108, 0.0121, 0.0119, 0.0124, 0.0113, 0.0106, 0.0111] },
      ],
    },
  },
  {
    name: 'truncated axis below zero',
    chart: {
      type: 'line',
      title: 'Temperature of the cold store',
      x: days(8),
      series: [{ name: 'Celsius', values: [-98, -97, -99, -96, -95.5, -97, -98, -96] }],
    },
  },
  {
    name: 'cumulative',
    chart: {
      type: 'line',
      title: 'Orders this month',
      cumulative: true,
      incomplete: 1,
      x: days(28),
      series: [{ name: 'Orders', values: wave(28, 40, 22) }],
      references: [{ label: 'Goal', value: 1200 }],
    },
  },
  {
    name: 'numeric x, duration',
    chart: {
      type: 'line',
      title: 'Response time by load',
      xLabel: 'Requests per second',
      format: 'duration',
      x: [10, 20, 50, 100, 150, 400],
      series: [
        { name: 'p50', values: [0.12, 0.13, 0.14, 0.2, 0.32, 1.9] },
        { name: 'p95', values: [0.3, 0.32, 0.41, 0.8, 1.7, 7.4] },
      ],
    },
  },
  {
    name: 'hours',
    chart: {
      type: 'line',
      title: 'Requests',
      format: 'compact',
      x: Array.from({ length: 72 }, (_, i) => new Date(START + i * 3_600_000).toISOString()),
      series: [{ name: 'Requests', values: wave(72, 52_000, 22_000) }],
    },
  },
  {
    name: 'two years of weeks',
    chart: {
      type: 'line',
      title: 'Weekly signups',
      x: days(728, START - 400 * DAY).filter((_, index) => index % 7 === 0),
      series: [{ name: 'Signups', values: wave(104, 300, 80, 2) }],
    },
  },
  ...common('line', days(28)),
]

const area: Story[] = [
  {
    name: 'stacked',
    chart: {
      type: 'area',
      stacked: true,
      title: 'Revenue by plan',
      format: 'currency:USD',
      x: months(18),
      series: [
        { name: 'Pro', values: wave(18, 21_000, 2000, 700) },
        { name: 'Team', values: wave(18, 12_000, 1500, 500, 2) },
        { name: 'Starter', values: wave(18, 8000, 900, -80, 3) },
      ],
      incomplete: 1,
    },
  },
  {
    name: 'single',
    chart: {
      type: 'area',
      title: 'Storage used',
      yLabel: 'Gigabytes',
      x: days(60),
      series: [{ name: 'Storage', values: wave(60, 120, 10, 3) }],
      incomplete: 3,
    },
  },
  {
    name: 'stacked with gaps',
    chart: {
      type: 'area',
      stacked: true,
      title: 'Tickets by channel',
      x: days(14),
      series: [
        { name: 'Email', values: wave(14, 40, 9) },
        { name: 'Chat', values: wave(14, 30, 9, 1, 2).map((value, i) => (i < 5 ? null : value)) },
        { name: 'Phone', values: wave(14, 15, 5, 0, 3) },
      ],
    },
  },
  ...common('area', days(28)),
]

const bar: Story[] = [
  {
    name: 'forty names that begin alike',
    chart: {
      type: 'bar',
      title: 'Use by group',
      x: Array.from({ length: 40 }, (_, index) => `Group number ${index + 1}`),
      series: [{ name: 'Sessions', values: wave(40, 400, 300, 5) }],
    },
  },
  {
    name: 'one series, labels',
    chart: {
      type: 'bar',
      title: 'Orders by country',
      x: countries,
      series: [{ name: 'Orders', values: [1840, 1420, 1290, 660, 410, 380, 122] }],
    },
  },
  {
    name: 'labels under a goal',
    chart: {
      type: 'bar',
      title: 'Orders per month',
      x: months(12),
      series: [{ name: 'Orders', values: [61, 58, 70, 74, 72, 80, 85, 83, 90, 88, 94, 98] }],
      references: [{ label: 'Goal', value: 100 }],
    },
  },
  {
    name: 'grouped',
    chart: {
      type: 'bar',
      title: 'Conversion by device',
      format: 'percent',
      x: ['Desktop', 'Mobile', 'Tablet'],
      series: [
        { name: 'Control', values: [0.042, 0.021, 0.031] },
        { name: 'One page', values: [0.047, 0.029, 0.03] },
      ],
    },
  },
  {
    name: 'stacked',
    chart: {
      type: 'bar',
      stacked: true,
      title: 'New subscriptions by plan',
      x: months(12),
      series: [
        { name: 'Pro', values: wave(12, 90, 20, 4) },
        { name: 'Team', values: wave(12, 60, 18, 3, 2) },
        { name: 'Starter', values: wave(12, 45, 18, 0, 3) },
      ],
      incomplete: 1,
      references: [{ label: 'Goal', value: 260 }],
    },
  },
  {
    name: 'horizontal',
    chart: {
      type: 'bar',
      horizontal: true,
      title: 'Revenue by landing page',
      format: 'currency:USD',
      x: [
        '/pricing',
        '/',
        '/blog/how-we-price-usage-based-products',
        '/docs',
        '/compare',
        '/about',
      ],
      series: [{ name: 'Revenue', values: [18_200, 12_750, 9400, 3100, 940, 0] }],
      references: [{ label: 'Average', value: 7398 }],
    },
  },
  {
    name: 'horizontal, parts that overlap',
    chart: {
      type: 'bar',
      horizontal: true,
      title: 'Features used by active people',
      x: ['Reports', 'Alerts', 'Export'],
      series: [{ name: 'People', values: [4100, 2650, 940] }],
      references: [{ label: 'All active people', value: 5200 }],
    },
  },
  {
    name: 'horizontal, stacked, axis labels',
    chart: {
      type: 'bar',
      horizontal: true,
      stacked: true,
      title: 'Time spent by step',
      format: 'duration',
      xLabel: 'Step',
      yLabel: 'Time per visitor',
      x: ['Cart', 'Address', 'Payment', 'Review'],
      series: [
        { name: 'Desktop', values: [42, 95, 130, 20] },
        { name: 'Mobile', values: [55, 160, 210, 31] },
      ],
    },
  },
  {
    name: 'missing days, comparison',
    chart: {
      type: 'bar',
      title: 'Signups',
      x: days(14).filter((_, index) => index !== 5 && index !== 6),
      series: [{ name: 'Signups', values: wave(12, 60, 25), previous: wave(12, 50, 20, 0, 2) }],
      compareLabel: 'Two weeks before',
      incomplete: 1,
    },
  },
  {
    name: 'stacked, negative',
    chart: {
      type: 'bar',
      stacked: true,
      title: 'Revenue movements',
      format: 'currency:USD',
      x: months(6),
      series: [
        { name: 'New', values: [4200, 3900, 5100, 4800, 5600, 6100] },
        { name: 'Expansion', values: [1100, 1500, 900, 2100, 1800, 2400] },
        { name: 'Churn', values: [-1900, -2100, -1700, -2600, -1500, -2200] },
      ],
      colors: { Churn: 2, New: 1, Expansion: 4 },
    },
  },
  {
    name: 'horizontal, negative',
    chart: {
      type: 'bar',
      horizontal: true,
      title: 'Change by country',
      format: 'percent',
      x: countries,
      series: [{ name: 'Change', values: [0.12, 0.08, -0.03, 0.005, -0.14, 0, null] }],
    },
  },
  ...common('bar', days(10)),
]

const slope: Story[] = [
  {
    name: 'four series',
    chart: {
      type: 'slope',
      title: 'Share of traffic',
      format: 'percent',
      x: ['Q1 2026', 'Q2 2026'],
      series: [
        { name: 'Search', values: [0.41, 0.33] },
        { name: 'Direct', values: [0.27, 0.29] },
        { name: 'Referral', values: [0.2, 0.28] },
        { name: 'Ads', values: [0.12, 0.1] },
      ],
    },
  },
  ...common('slope', ['2026-01', '2026-02']),
]

const kpi: Story[] = [
  {
    name: 'change and trend',
    chart: {
      type: 'kpi',
      title: 'Monthly recurring revenue',
      value: 48_200,
      previous: 45_100,
      compareLabel: 'last month',
      format: 'currency:USD',
      x: months(12),
      trend: [31000, 32500, 34100, 33800, 36200, 38900, 40100, 41700, 41200, 44800, 45100, 48200],
    },
  },
  { name: 'only data', chart: { type: 'kpi', value: 1_284_302 } },
  {
    name: 'percent, down',
    chart: {
      type: 'kpi',
      title: 'Conversion',
      value: 0.0312,
      previous: 0.0348,
      format: 'percent',
    },
  },
  {
    name: 'compact',
    chart: { type: 'kpi', title: 'Events', value: 1_284_302_999, format: 'compact' },
  },
  {
    name: 'duration',
    chart: {
      type: 'kpi',
      title: 'Time to value',
      value: 93_600,
      previous: 93_600,
      format: 'duration',
    },
  },
  {
    name: 'negative',
    chart: {
      type: 'kpi',
      title: 'Net change',
      value: -1240.5,
      previous: 300,
      format: 'currency:EUR',
    },
  },
  {
    name: 'previous zero',
    chart: { type: 'kpi', title: 'Signups', value: 12, previous: 0 },
  },
  { name: 'no value', chart: { type: 'kpi', title: 'Refunds', value: null, previous: 12 } },
  {
    name: 'trend with gaps',
    chart: {
      type: 'kpi',
      title: 'Latency',
      value: 0.21,
      format: 'duration',
      trend: [0.2, 0.22, null, 0.31, null, 0.24, 0.21],
    },
  },
  { name: 'empty', chart: { type: 'kpi', title: 'Revenue' } as ChartProps },
  {
    name: 'loading',
    chart: { type: 'kpi', title: 'Revenue', loading: true } as ChartProps,
  },
  {
    name: 'error',
    chart: { type: 'kpi', title: 'Revenue', value: 1, error: 'The request timed out.' },
  },
  {
    name: 'invalid',
    chart: { type: 'kpi', title: 'Revenue', value: '12' } as unknown as ChartProps,
  },
  {
    name: 'streaming',
    streamed: 0.7,
    chart: {
      type: 'kpi',
      title: 'Orders',
      value: 912,
      previous: 800,
      trend: wave(30, 800, 100, 4),
    },
  },
  {
    name: 'long and huge, narrow',
    width: 280,
    chart: {
      type: 'kpi',
      title: 'Lifetime value of all customers that have ever subscribed to any plan',
      value: 98_765_432_109.87,
      previous: 87_654_321_098,
      format: 'currency:USD',
      compareLabel: 'the same day of the previous quarter',
    },
  },
]

export const stories: Record<ChartType, Story[]> = {
  line,
  area,
  bar,
  slope,
  kpi,
  'lifecycle-bar': lifecycleBar,
  pie,
  donut,
  'proportion-bar': proportionBar,
  map,
  funnel,
  scatter,
  boxplot,
  histogram,
  heatmap,
  'retention-heatmap': retentionHeatmap,
  'retention-curve': retentionCurve,
  sankey,
  'funnel-flow': funnelFlow,
  'metric-tree': metricTree,
  tree,
  network,
  table,
}

/** A repeatable random walk with one spike and one gap, which have to stay visible. */
function walk(count: number, seed: number): (number | null)[] {
  let random = seed
  let value = 1000 * seed + 2000
  const values = Array.from({ length: count }, (): number | null => {
    random = (random * 16_807) % 2_147_483_647
    value += (random / 2_147_483_647 - 0.5) * 60
    return Math.round(value * 100) / 100
  })
  values[Math.floor(count * 0.3)] = value * 2
  return values.fill(null, Math.floor(count * 0.6), Math.floor(count * 0.63))
}

const largeScatter: Story = {
  name: 'scatter',
  width: 900,
  chart: {
    type: 'scatter',
    title: '5 series of 10,000 points',
    series: Array.from({ length: 5 }, (_, index) => {
      const next = random(index + 1)
      return {
        name: plans[index]!,
        points: Array.from({ length: 10_000 }, () => ({
          x: bell(next) * 1000,
          y: bell(next) * 400 + index * 120,
        })),
      }
    }),
  },
}

/** More points than pixels. Not part of `stories`, as streaming them by character takes forever. */
export const large: Story[] = [
  ...(
    [
      { type: 'line' },
      { type: 'area' },
      { type: 'area', stacked: true },
      { type: 'bar' },
      { type: 'bar', stacked: true },
    ] as const
  ).map((props) => ({
    name: `${'stacked' in props ? 'stacked ' : ''}${props.type}`,
    width: 900,
    chart: {
      ...props,
      title: '5 series of 10,000 points',
      x: Array.from({ length: 10_000 }, (_, index) =>
        new Date(START + index * 60_000).toISOString(),
      ),
      series: Array.from({ length: 5 }, (_, index) => ({
        name: plans[index]!,
        values: walk(10_000, index + 1),
      })),
    },
  })),
  largeScatter,
]
