import type { GraphSpec, TreeSpec } from '../../src/schema/index.ts'
import { states, type Story } from '../story.ts'

const revenue: TreeSpec = {
  type: 'tree',
  title: 'What makes the revenue',
  compareLabel: 'Last month',
  nodes: [
    {
      id: 'revenue',
      label: 'Revenue',
      value: 128_400,
      previous: 119_800,
      format: 'currency:USD',
      status: 'good',
    },
    { id: 'orders', label: 'Orders', value: 2140, previous: 2210, status: 'warning' },
    { id: 'aov', label: 'Order value', value: 60, previous: 54.2, format: 'currency:USD' },
    { id: 'visitors', label: 'Visitors', value: 71_300, previous: 66_900, status: 'good' },
    {
      id: 'conversion',
      label: 'Conversion',
      value: 0.03,
      previous: 0.033,
      format: 'percent',
      status: 'bad',
      description: 'Orders by visitors, counted within 7 days.',
    },
    {
      id: 'load',
      label: 'Load time',
      value: 2.4,
      previous: 1.9,
      format: 'duration',
      status: 'bad',
    },
    { id: 'reviews', label: 'Product reviews', value: null },
  ],
  links: [
    { source: 'orders', target: 'revenue', kind: 'component', label: '×' },
    { source: 'aov', target: 'revenue', kind: 'component', label: '×' },
    { source: 'visitors', target: 'orders', kind: 'component' },
    { source: 'conversion', target: 'orders', kind: 'component' },
    { source: 'load', target: 'conversion', kind: 'driver', label: '−0.4' },
    { source: 'reviews', target: 'conversion', kind: 'driver' },
  ],
}

const wide: TreeSpec = {
  type: 'tree',
  title: 'Sales by region',
  format: 'compact',
  nodes: [
    { id: 'all', label: 'All regions', value: 9_400_000 },
    ...Array.from({ length: 9 }, (_, index) => ({
      id: `r${index}`,
      label: `Region with a long name ${index + 1}`,
      value: 2_000_000 / (index + 1),
    })),
  ],
  links: Array.from({ length: 9 }, (_, index) => ({
    source: `r${index}`,
    target: 'all',
    kind: 'component' as const,
  })),
}

/** The links go from parent to child, which is the wrong way around. */
const wrong = {
  links: [
    { source: 'revenue', target: 'orders', kind: 'component' },
    { source: 'revenue', target: 'aov', kind: 'component' },
    { source: 'orders', target: 'visitors', kind: 'part' },
  ],
}

export const tree: Story[] = [
  { name: 'metrics', chart: revenue },
  { name: 'to the right', chart: { ...revenue, direction: 'right' } },
  { name: 'many children, no change', chart: wide },
  { name: 'lower than it needs', chart: { ...wide, height: 200, direction: 'right' } },
  {
    name: 'four levels',
    width: 900,
    chart: {
      ...revenue,
      title: 'Revenue and what drives it',
      nodes: [
        ...revenue.nodes,
        {
          id: 'images',
          label: 'Size of images',
          value: 4_200_000,
          previous: 3_100_000,
          format: 'compact',
        },
        { id: 'ads', label: 'Ads', value: 18_200, previous: 18_200, format: 'currency:USD' },
      ],
      links: [
        ...revenue.links,
        { source: 'images', target: 'load', kind: 'driver', label: 'strong' },
        { source: 'ads', target: 'visitors', kind: 'driver' },
      ],
    },
  },
  {
    name: 'only names',
    chart: {
      type: 'tree',
      nodes: [{ id: 'Growth' }, { id: 'New users' }, { id: 'Retention' }],
      links: [
        { source: 'New users', target: 'Growth', kind: 'component' },
        { source: 'Retention', target: 'Growth', kind: 'driver' },
      ],
    },
  },
  ...states(revenue, ['nodes', 'links'], wrong),
]

const relations: GraphSpec = {
  type: 'graph',
  title: 'What moves retention',
  nodes: [
    {
      id: 'speed',
      label: 'Load time',
      value: 2.4,
      previous: 1.9,
      format: 'duration',
      status: 'bad',
    },
    { id: 'errors', label: 'Error rate', value: 0.012, previous: 0.012, format: 'percent' },
    { id: 'use', label: 'Features used', value: 3.4, previous: 3.1, status: 'good' },
    { id: 'invites', label: 'Invites', value: 820, previous: 690, status: 'good' },
    { id: 'retention', label: 'Retention, week 4', value: 0.31, previous: 0.29, format: 'percent' },
    { id: 'mrr', label: 'MRR', value: 48_200, previous: 45_100, format: 'currency:USD' },
  ],
  links: [
    { source: 'speed', target: 'use', kind: 'driver', label: '−0.4' },
    { source: 'errors', target: 'retention', kind: 'driver', label: '−0.2' },
    { source: 'use', target: 'retention', kind: 'driver', label: '+0.6' },
    { source: 'use', target: 'invites', kind: 'driver', label: '+0.3' },
    { source: 'invites', target: 'retention', kind: 'driver' },
    { source: 'retention', target: 'mrr', kind: 'component' },
    { source: 'invites', target: 'mrr', kind: 'driver' },
    // A circle: who pays invites others.
    { source: 'mrr', target: 'invites', kind: 'driver', label: '+0.1' },
  ],
}

export const graph: Story[] = [
  { name: 'relations with a circle', chart: relations, width: 900 },
  { name: 'in a column', chart: relations },
  {
    name: 'both ways',
    chart: {
      type: 'graph',
      title: 'Price and demand',
      nodes: [{ id: 'Price' }, { id: 'Demand' }],
      links: [
        { source: 'Price', target: 'Demand', kind: 'driver', label: '−1' },
        { source: 'Demand', target: 'Price', kind: 'driver', label: '+1' },
      ],
    },
  },
  {
    name: 'not linked',
    chart: { type: 'graph', title: 'Metrics', nodes: revenue.nodes.slice(0, 3), links: [] },
  },
  ...states(relations, ['nodes', 'links'], {
    nodes: [{ id: 'speed', status: 'red' }, { id: 'speed' }],
    links: [{ source: 'speed', target: 'speed', kind: 'driver' }],
  }),
]
