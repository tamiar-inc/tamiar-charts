import type { TableSpec } from '../../src/schema/index.ts'
import { days, states, type Story, wave } from '../story.ts'

const pages: TableSpec = {
  type: 'table',
  title: 'Landing pages',
  columns: [
    { label: 'Page' },
    { label: 'Owner' },
    { label: 'Visits' },
    { label: 'Conversion', format: 'percent' },
    { label: 'Revenue', format: 'currency:USD' },
    { label: 'Changed' },
  ],
  rows: [
    ['/pricing', 'Growth', 18_240, 0.041, 48_200, '2026-01-12'],
    ['/', 'Brand', 71_300, 0.012, 31_900.5, '2025-11-03'],
    ['/docs', 'Support', 9120, null, null, '2026-02-01'],
    ['/compare', 'Growth', 2210, 0.067, 12_400, '2025-12-20'],
  ],
}

export const table: Story[] = [
  { name: 'pages', chart: pages, width: 700 },
  {
    name: 'sixty rows',
    chart: {
      type: 'table',
      title: 'Orders per day',
      columns: [{ label: 'Day' }, { label: 'Orders' }, { label: 'Refunds' }],
      rows: days(60).map((day, index) => [day, wave(60, 90, 20)[index]!, index % 5]),
    },
  },
  {
    name: 'given height, long texts, huge',
    chart: {
      type: 'table',
      title: 'Longest names',
      height: 180,
      columns: [{ label: 'Checkout variant' }, { label: 'What it changes' }, { label: 'Events' }],
      rows: Array.from({ length: 8 }, (_, index) => [
        `Checkout with saved payment method and one-click confirmation ${index + 1}`,
        'Moves the address after the payment and leaves out the account',
        4_200_000_000_000 * (index + 1),
      ]),
    },
  },
  {
    name: 'one format, years',
    chart: {
      type: 'table',
      format: 'percent',
      columns: [{ label: 'Channel' }, { label: 'Founded', format: 'number' }, { label: 'Share' }],
      rows: [
        ['Search', 1998, 0.41],
        ['Ads', 2004, -0.02],
      ],
    },
  },
  ...states(pages, ['columns', 'rows'], {
    columns: [{ label: 'Page', format: 'text' }],
    rows: [['/', 1], 'pricing'],
  }),
]
