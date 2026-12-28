import type { NetworkSpec, TreeSpec } from '../../src/schema/index.ts'
import { states, type Story } from '../story.ts'

const sales: TreeSpec = {
  type: 'tree',
  title: 'Sales by region and city',
  format: 'currency:USD',
  compareLabel: 'Last quarter',
  nodes: [
    { id: 'all', label: 'All regions', value: 912_000, previous: 861_000, status: 'good' },
    { id: 'apac', label: 'APAC', value: 510_000, previous: 443_000, status: 'good' },
    { id: 'emea', label: 'EMEA', value: 402_000, previous: 418_000, status: 'warning' },
    { id: 'berlin', label: 'Berlin', value: 121_000, previous: 149_000, status: 'bad' },
    { id: 'paris', label: 'Paris', value: 281_000, previous: 269_000 },
  ],
  links: [
    { source: 'apac', target: 'all', kind: 'component', label: '56%' },
    { source: 'emea', target: 'all', kind: 'component', label: '44%' },
    { source: 'berlin', target: 'emea', kind: 'component' },
    { source: 'paris', target: 'emea', kind: 'component' },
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
    { source: 'all', target: 'emea', kind: 'component' },
    { source: 'all', target: 'apac', kind: 'component' },
    { source: 'emea', target: 'berlin', kind: 'part' },
  ],
}

export const tree: Story[] = [
  { name: 'regions and cities', chart: sales },
  { name: 'to the right', chart: { ...sales, direction: 'right' } },
  {
    name: 'with sublabels',
    chart: {
      ...sales,
      nodes: sales.nodes.map((node, index) => ({
        ...node,
        ...(index < 3 && { sublabel: index === 0 ? 'This quarter' : 'All stores and online' }),
      })),
    },
  },
  { name: 'many children, no change', chart: wide },
  { name: 'lower than it needs', chart: { ...wide, height: 200, direction: 'right' } },
  {
    name: 'four levels',
    width: 900,
    chart: {
      ...sales,
      title: 'Sales by region, city and channel',
      nodes: [
        ...sales.nodes,
        { id: 'taipei', label: 'Taipei', value: 298_000, previous: 251_000, status: 'good' },
        {
          id: 'tokyo',
          label: 'Tokyo',
          value: 212_000,
          previous: 192_000,
          description: 'The second store opened in May.',
        },
        { id: 'osaka', label: 'Osaka', value: null },
        { id: 'store', label: 'Store', value: 187_000, previous: 176_000 },
        { id: 'online', label: 'Online', value: 111_000, previous: 75_000 },
      ],
      links: [
        ...sales.links,
        { source: 'taipei', target: 'apac', kind: 'component' },
        { source: 'tokyo', target: 'apac', kind: 'component' },
        { source: 'osaka', target: 'apac', kind: 'component' },
        { source: 'store', target: 'taipei', kind: 'component' },
        { source: 'online', target: 'taipei', kind: 'component', label: 'new' },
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
  ...states(sales, ['nodes', 'links'], wrong),
]

const relations: NetworkSpec = {
  type: 'network',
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

export const network: Story[] = [
  { name: 'relations with a circle', chart: relations, width: 900 },
  { name: 'in a column', chart: relations },
  {
    name: 'with sublabels',
    chart: {
      ...relations,
      nodes: relations.nodes.map((node) => ({ ...node, sublabel: 'Last 30 days' })),
    },
    width: 900,
  },
  {
    name: 'both ways',
    chart: {
      type: 'network',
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
    chart: {
      type: 'network',
      title: 'Metrics',
      nodes: relations.nodes.slice(0, 3),
      links: [],
    },
  },
  ...states(relations, ['nodes', 'links'], {
    nodes: [{ id: 'speed', status: 'red' }, { id: 'speed' }],
    links: [{ source: 'speed', target: 'speed', kind: 'driver' }],
  }),
]
