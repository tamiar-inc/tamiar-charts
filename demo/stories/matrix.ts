import type { HeatmapSpec, RetentionHeatmapSpec } from '../../src/schema/index.ts'
import { DAY, days, months, random, START, states, type Story, wave } from '../story.ts'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const visits: HeatmapSpec = {
  type: 'heatmap',
  title: 'Visits by weekday and hour',
  xLabel: 'Hour',
  x: Array.from({ length: 24 }, (_, hour) => hour),
  y: weekdays,
  values: weekdays.map((_, day) =>
    Array.from({ length: 24 }, (_, hour) =>
      Math.round((day > 4 ? 60 : 140) * (1 + Math.sin((hour - 8) / 3.8)) + ((hour * day) % 7) * 6),
    ),
  ),
}

export const heatmap: Story[] = [
  { name: 'weekday and hour', chart: visits },
  {
    name: 'labels, gaps, negative',
    chart: {
      type: 'heatmap',
      title: 'Change of the conversion by country and device',
      format: 'percent',
      x: ['Desktop', 'Mobile', 'Tablet'],
      y: ['Taiwan', 'Japan', 'Germany', 'Brazil'],
      values: [
        [0.12, -0.034, 0],
        [0.051, 0.022, null],
        [-0.18, -0.09, 0.004],
        [0.07, null, -0.02],
      ],
    },
  },
  {
    name: 'far from zero, months',
    chart: {
      type: 'heatmap',
      title: 'Uptime',
      format: 'percent',
      x: months(12),
      y: ['API', 'Web', 'Worker'],
      values: [1, 2, 3].map((seed) => wave(12, 9950, 45, 0, seed).map((value) => value / 10_000)),
    },
  },
  {
    name: 'missing day, only losses',
    chart: {
      type: 'heatmap',
      title: 'Change by day',
      format: 'percent',
      x: ['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05'],
      y: ['Web', 'Mobile'],
      values: [
        [-0.1, -0.2, -0.05, 0],
        [-0.02, 0, -0.15, -0.08],
      ],
    },
  },
  {
    name: 'many rows and columns',
    chart: {
      type: 'heatmap',
      title: 'Errors by service and day',
      height: 320,
      x: days(90),
      y: Array.from({ length: 40 }, (_, index) => `Service ${index + 1}`),
      values: Array.from({ length: 40 }, (_, index) => {
        const next = random(index + 1)
        return Array.from({ length: 90 }, () => Math.round(next() ** 6 * 400))
      }),
    },
  },
  {
    name: 'narrow, long labels, huge',
    width: 280,
    chart: {
      type: 'heatmap',
      title: 'Events by feature and plan',
      xLabel: 'Plan at the time of the event, not the plan of today',
      yLabel: 'Feature by its name in the navigation of the product',
      x: ['Free', 'Professional', 'Enterprise'],
      y: ['Dashboards for teams', 'Alerts by email', 'Export'],
      values: [
        [1.2e9, 8.4e9, 3.1e10],
        [4e8, 2.2e9, 9.9e9],
        [0, 1.1e7, 6e8],
      ],
    },
  },
  { name: 'all zero', chart: { ...visits, values: visits.values.map((row) => row.map(() => 0)) } },
  ...states(visits, ['x', 'y', 'values'], { values: [1, 2], y: 'days' }),
]

const weeks = days(56, START + 4 * DAY).filter((_, index) => index % 7 === 0)

/** The later a cohort started, the fewer of its weeks have begun, and the last is not over. */
const cohorts: RetentionHeatmapSpec['series'] = weeks.map((name, index) => {
  const size = 1200 + ((index * 217) % 500)
  const values = Array.from({ length: 8 - index }, (_, week) =>
    week === 0 ? size : Math.round((size * (0.46 + index * 0.01)) / week ** 0.6),
  )
  values.push(Math.round(values.at(-1)! * 0.4))
  return { name, size, values: values.slice(0, 8), ...(index > 0 && { incomplete: 1 }) }
})

const weekly: RetentionHeatmapSpec = {
  type: 'retention-heatmap',
  title: 'People who come back',
  interval: 'week',
  x: [0, 1, 2, 3, 4, 5, 6, 7],
  series: cohorts,
}

const low: Pick<RetentionHeatmapSpec, 'x' | 'series'> = {
  x: [0, 1, 3, 7, 14, 30],
  series: [
    { name: 'Search', size: 48_200, values: [48_200, 2410, 1320, 980, 610, 402] },
    { name: 'Ads', size: 91_000, values: [91_000, 1910, 820, 455, 180, 0] },
    { name: 'Nobody', size: 0, values: [0, 0, 0] },
  ],
}

const invalid = { x: [0, 2, 1], series: [{ name: '2026-01', size: 10, values: [10, 45] }] }

export const retentionHeatmap: Story[] = [
  { name: 'weeks', chart: weekly },
  {
    name: 'low, chosen days',
    chart: { type: 'retention-heatmap', title: 'Retention by channel', ...low },
  },
  {
    name: 'thirty cohorts of days',
    chart: {
      type: 'retention-heatmap',
      title: 'Daily cohorts',
      x: Array.from({ length: 15 }, (_, day) => day),
      series: days(30).map((name, index) => ({
        name,
        size: 300 + ((index * 37) % 90),
        values: Array.from({ length: Math.min(15, 30 - index) }, (_, day) =>
          Math.round((300 * 0.6) / (day + 1) ** 0.7),
        ),
        incomplete: index > 14 ? 1 : 0,
      })),
    },
  },
  ...states(weekly, ['x', 'series'], invalid),
]

const curve = { ...weekly, type: 'retention-curve' as const }

export const retentionCurve: Story[] = [
  { name: 'three cohorts', chart: { ...curve, series: cohorts.slice(0, 3) } },
  {
    name: 'true distance of days, goal',
    chart: {
      type: 'retention-curve',
      title: 'Retention by channel',
      ...low,
      references: [{ label: 'Goal', value: 0.2 }],
    },
  },
  { name: 'eight cohorts', chart: curve },
  ...states({ ...curve, series: cohorts.slice(2, 5) }, ['x', 'series'], invalid),
]
