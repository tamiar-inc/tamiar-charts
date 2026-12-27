import type { LifecycleSpec, StickinessSpec } from '../../src/schema/index.ts'
import { days, START, DAY, states, type Story, wave } from '../story.ts'

const weeks = days(84, START + 4 * DAY).filter((_, index) => index % 7 === 0)

const lifecycleSpec: LifecycleSpec = {
  type: 'lifecycle',
  title: 'Weekly active people',
  incomplete: 1,
  x: weeks,
  series: [
    { name: 'new', values: wave(12, 320, 60, 6) },
    { name: 'returning', values: wave(12, 640, 50, 22, 2) },
    { name: 'resurrecting', values: wave(12, 90, 30, 2, 3) },
    { name: 'dormant', values: wave(12, 280, 60, 8, 4) },
  ],
}

export const lifecycle: Story[] = [
  { name: 'weeks', chart: lifecycleSpec },
  {
    name: 'one stage, huge, goal',
    chart: {
      type: 'lifecycle',
      title: 'People who left',
      x: ['2026-01', '2026-02', '2026-03'],
      series: [{ name: 'dormant', values: [4_200_000_000, 3_900_000_000, 0] }],
      references: [{ label: 'Forecast', value: -4_000_000_000 }],
    },
  },
  {
    name: 'missing value',
    chart: {
      type: 'lifecycle',
      title: 'Monthly active people',
      x: ['2026-01', '2026-02', '2026-03', '2026-04'],
      series: [
        { name: 'new', values: [30, null, 30, 30] },
        { name: 'returning', values: [50, 50, 50, 50] },
        { name: 'dormant', values: [5, 5, null, 5] },
      ],
    },
  },
  ...states(lifecycleSpec, ['x', 'series'], {
    series: [{ name: 'churned', values: [-20] }],
  }),
]

const stickinessSpec: StickinessSpec = {
  type: 'stickiness',
  title: 'Active days in the last week',
  x: [1, 2, 3, 4, 5, 6, 7],
  series: [{ name: 'People', values: [1240, 610, 402, 290, 214, 160, 205] }],
}

export const stickiness: Story[] = [
  { name: 'days', chart: stickinessSpec },
  {
    name: 'weeks, two groups, comparison',
    chart: {
      type: 'stickiness',
      title: 'Active weeks in the last month',
      interval: 'week',
      x: [1, 2, 3, 4],
      series: [
        { name: 'Web', values: [820, 540, 330, 610], previous: [860, 500, 300, 520] },
        { name: 'Mobile', values: [410, 380, 290, 720], previous: [450, 370, 310, 600] },
      ],
      compareLabel: 'Month before',
    },
  },
  {
    name: '30 days',
    chart: {
      type: 'stickiness',
      title: 'Active days in the last month',
      x: Array.from({ length: 30 }, (_, index) => index + 1),
      series: [
        {
          name: 'People',
          values: Array.from({ length: 30 }, (_, index) => Math.round(9000 / (index + 1.5))),
        },
      ],
    },
  },
  ...states(stickinessSpec, ['x', 'series'], { x: [1, 3, 4], interval: 'daily' }),
]
