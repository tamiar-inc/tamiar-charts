import type { BoxplotSpec, HistogramSpec, ScatterSpec } from '../../src/schema/index.ts'
import { bell, days, random, states, type Story } from '../story.ts'

const cloud = (count: number, seed: number, slope: number) => {
  const next = random(seed)
  return Array.from({ length: count }, () => {
    const x = Math.round(bell(next) * 120)
    return { x, y: Math.round((x * slope + bell(next) * 60) * 10) / 10 }
  })
}

const effort: ScatterSpec = {
  type: 'scatter',
  title: 'Support tickets by size of the team',
  xLabel: 'People',
  yLabel: 'Tickets per week',
  series: [
    { name: 'Free', points: cloud(24, 7, 0.9) },
    { name: 'Paid', points: cloud(18, 11, 0.4) },
  ],
}

const countries = ['Taiwan', 'Japan', 'Germany', 'Brazil', 'France', 'Korea', 'Spain']

export const scatter: Story[] = [
  { name: 'two series', chart: effort },
  {
    name: 'sizes, labels, references',
    chart: {
      type: 'scatter',
      title: 'Conversion and order value by country',
      format: 'percent',
      xFormat: 'currency:USD',
      sizeFormat: 'currency:USD',
      xLabel: 'Average order',
      yLabel: 'Conversion',
      sizeLabel: 'revenue',
      series: [
        {
          name: 'Countries',
          points: countries.map((label, index) => ({
            label,
            x: 28 + ((index * 17) % 60),
            y: 0.012 + ((index * 7) % 5) * 0.008,
            size: 90_000 / (index + 1),
          })),
        },
      ],
      references: [
        { label: 'Average', value: 0.027 },
        { label: 'Free shipping', x: 50 },
      ],
    },
  },
  {
    name: 'some sizes unknown',
    chart: {
      type: 'scatter',
      title: 'Projects',
      sizeLabel: 'budget',
      series: [
        {
          name: 'Projects',
          points: [
            { x: 1, y: 1, size: 500 },
            { x: 2, y: 3 },
            { x: 3, y: 2, size: 1000 },
            { x: 4, y: 2, size: 0 },
          ],
        },
      ],
    },
  },
  {
    name: 'far from zero, dates',
    chart: {
      type: 'scatter',
      title: 'Response time of each deploy',
      format: 'duration',
      xFormat: 'date',
      series: [
        {
          name: 'Deploys',
          points: Array.from({ length: 30 }, (_, index) => ({
            x: Date.UTC(2026, 0, 1 + index * 3, (index * 7) % 24),
            y: 0.21 + ((index * 13) % 10) * 0.004,
          })),
        },
      ],
    },
  },
  {
    name: 'eight series',
    chart: {
      ...effort,
      series: Array.from({ length: 8 }, (_, index) => ({
        name: `Group ${index + 1}`,
        points: cloud(12, index + 3, 0.3 + index * 0.1),
      })),
    },
  },
  {
    name: 'negative, huge',
    chart: {
      type: 'scatter',
      title: 'Profit by revenue',
      format: 'currency:USD',
      xFormat: 'currency:USD',
      series: [
        {
          name: 'Products',
          points: [
            { x: 1_200_000_000, y: -340_000_000 },
            { x: 5_400_000_000, y: 910_000_000 },
            { x: 9_800_000_000, y: 2_300_000_000 },
          ],
        },
      ],
    },
  },
  {
    name: 'one point',
    chart: {
      type: 'scatter',
      title: 'First result',
      series: [{ name: 'Test', points: [{ x: 3, y: 4 }] }],
    },
  },
  {
    name: 'narrow, long labels',
    width: 280,
    chart: {
      ...effort,
      xLabel: 'People who were active in the team during the last month',
      references: [{ label: 'What one person can answer', value: 60 }],
    },
  },
  ...states(effort, ['series'], {
    series: [{ name: 'Free', points: [{ x: 1, y: '2' }, { x: 3 }] }],
  }),
]

const loadTimes: BoxplotSpec = {
  type: 'boxplot',
  title: 'Load time by page',
  format: 'duration',
  boxes: [
    { label: 'Home', min: 0.4, q1: 0.9, median: 1.2, q3: 1.8, max: 3, mean: 1.5, count: 5210 },
    {
      label: 'Search',
      min: 0.6,
      q1: 1.4,
      median: 2.1,
      q3: 3.2,
      max: 5.6,
      mean: 2.6,
      count: 1840,
      outliers: [6.4, 7.1, 9.3],
    },
    {
      label: 'Checkout',
      min: 0.8,
      q1: 1.1,
      median: 1.3,
      q3: 1.6,
      max: 2.2,
      mean: 1.4,
      count: 930,
      outliers: [0.1, 3.4],
    },
  ],
}

export const boxplot: Story[] = [
  { name: 'pages', chart: loadTimes },
  {
    name: 'months, incomplete, goal',
    chart: {
      type: 'boxplot',
      title: 'Order value',
      format: 'currency:USD',
      incomplete: 1,
      boxes: Array.from({ length: 9 }, (_, index) => {
        const base = 40 + ((index * 5) % 13)
        return {
          // One month is missing.
          label: `2025-${String(index < 4 ? index + 1 : index + 2).padStart(2, '0')}`,
          min: base - 30,
          q1: base - 12,
          median: base,
          q3: base + 18,
          max: base + 50,
        }
      }),
      references: [{ label: 'Goal', value: 50 }],
    },
  },
  {
    name: 'thirty days, far from zero',
    chart: {
      type: 'boxplot',
      title: 'Battery voltage',
      boxes: days(30).map((label, index) => {
        const base = 3.7 + ((index * 7) % 10) / 100
        return {
          label,
          min: base - 0.1,
          q1: base - 0.03,
          median: base,
          q3: base + 0.03,
          max: base + 0.08,
        }
      }),
    },
  },
  {
    name: 'negative, no spread',
    chart: {
      type: 'boxplot',
      title: 'Change of the balance',
      boxes: [
        { label: 'Same', min: 0, q1: 0, median: 0, q3: 0, max: 0 },
        { label: 'Down', min: -400, q1: -250, median: -200, q3: -90, max: 10 },
      ],
    },
  },
  {
    name: 'narrow, long labels',
    width: 280,
    chart: {
      ...loadTimes,
      boxes: loadTimes.boxes.map((item) => ({ ...item, label: `Page of the ${item.label} flow` })),
    },
  },
  ...states(loadTimes, ['boxes'], {
    boxes: [{ label: 'Home', min: 2, q1: 1, median: 3, q3: 4, max: 5, outliers: [3] }],
  }),
]

const orders: HistogramSpec = {
  type: 'histogram',
  title: 'Orders by value',
  xFormat: 'currency:USD',
  xLabel: 'Order value',
  bins: [120, 480, 910, 760, 430, 210, 90, 40, 12, 3].map((count, index) => ({
    from: index * 25,
    to: (index + 1) * 25,
    count,
  })),
}

export const histogram: Story[] = [
  { name: 'even bins', chart: orders },
  {
    name: 'uneven bins, reference',
    chart: {
      type: 'histogram',
      title: 'Time to convert',
      xFormat: 'duration',
      bins: [
        { from: 0, to: 60, count: 320 },
        { from: 60, to: 300, count: 610 },
        { from: 300, to: 900, count: 420 },
        { from: 900, to: 3600, count: 380 },
      ],
      references: [{ label: 'Median', x: 280 }],
    },
  },
  {
    name: 'many bins, a gap',
    chart: {
      type: 'histogram',
      title: 'Session length',
      xFormat: 'duration',
      bins: Array.from({ length: 80 }, (_, index) => ({
        from: index * 15,
        to: (index + 1) * 15,
        count: Math.round(2400 * Math.exp(-(((index - 18) / 14) ** 2))),
      })).filter((_, index) => index < 50 || index > 55),
    },
  },
  {
    name: 'negative range, huge counts',
    chart: {
      type: 'histogram',
      title: 'Change after the update',
      bins: [-3, -2, -1, 0, 1, 2].map((from) => ({
        from,
        to: from + 1,
        count: 4_000_000_000 - from ** 2 * 300_000_000,
      })),
    },
  },
  {
    name: 'one bin, nothing in it',
    chart: { type: 'histogram', title: 'Refunds', bins: [{ from: 0, to: 10, count: 0 }] },
  },
  ...states(orders, ['bins'], {
    bins: [
      { from: 0, to: 10, count: 4 },
      { from: 5, to: 15, count: 4 },
    ],
  }),
]
