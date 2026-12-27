import type { LifecycleBarSpec } from '../../src/schema/index.ts'
import { days, START, DAY, states, type Story, wave } from '../story.ts'

const weeks = days(84, START + 4 * DAY).filter((_, index) => index % 7 === 0)

const lifecycleSpec: LifecycleBarSpec = {
  type: 'lifecycle-bar',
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

export const lifecycleBar: Story[] = [
  { name: 'weeks', chart: lifecycleSpec },
  {
    name: 'one stage, huge, goal',
    chart: {
      type: 'lifecycle-bar',
      title: 'People who left',
      x: ['2026-01', '2026-02', '2026-03'],
      series: [{ name: 'dormant', values: [4_200_000_000, 3_900_000_000, 0] }],
      references: [{ label: 'Forecast', value: -4_000_000_000 }],
    },
  },
  {
    name: 'missing value',
    chart: {
      type: 'lifecycle-bar',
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
