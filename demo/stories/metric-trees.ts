import type { MetricTreeSpec } from '../../src/schema/index.ts'
import { states, type Story } from '../story.ts'

type Links = MetricTreeSpec['links']

/** Links to one target. */
const linksTo = (target: string, kind: Links[number]['kind'], sources: string[]): Links =>
  sources.map((source) => ({ source, target, kind }))

const yearAgo = (value: number, growth: number) => ({
  value,
  previous: Math.round(value / (1 + growth)),
})

/** What Duolingo publishes, for a quarter of 2026. */
const duolingo: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'Duolingo 的指標樹',
  compareLabel: '去年同期',
  nodes: [
    { id: 'revenue', label: '季營收', ...yearAgo(309_000_000, 0.14), format: 'currency:USD' },
    {
      id: 'subscriptions',
      label: '訂閱營收',
      sublabel: '佔 87%',
      ...yearAgo(270_000_000, 0.18),
      format: 'currency:USD',
    },
    { id: 'ads', label: '廣告', ...yearAgo(20_800_000, -0.01), format: 'currency:USD' },
    { id: 'tests', label: '英文檢定', ...yearAgo(9_900_000, 0.02), format: 'currency:USD' },
    { id: 'purchases', label: '內購', ...yearAgo(6_900_000, -0.38), format: 'currency:USD' },
    { id: 'payers', label: '付費訂閱人數', ...yearAgo(13_100_000, 0.14) },
    {
      id: 'arpu',
      label: '每位訂閱營收',
      sublabel: '每月，推算',
      value: 7,
      format: 'currency:USD',
    },
    { id: 'new', label: '新增訂閱', sublabel: '可調：試用、付費牆', value: null },
    { id: 'renewal', label: '續訂率', sublabel: '可調：到期提醒', value: null },
    { id: 'plans', label: '方案組合', sublabel: '可調：價格、方案', value: null },
    {
      id: 'dau',
      label: '北極星：每日活躍用戶（DAU）',
      ...yearAgo(64_900_000, 0.29),
    },
    {
      id: 'staying',
      label: '持續使用的用戶',
      sublabel: '佔 DAU，2023 年數字',
      value: 0.9,
      format: 'percent',
    },
    { id: 'new-users', label: '新用戶', sublabel: '今天第一次用', value: null },
    { id: 'back-soon', label: '短期回流', sublabel: '離開 7–30 天', value: null },
    { id: 'back-late', label: '長期回流', sublabel: '離開超過 30 天', value: null },
    {
      id: 'curr',
      label: '現有用戶留存率（CURR）',
      sublabel: '影響 DAU 最大的數字',
      value: null,
    },
    { id: 'streak', label: '連續天數', sublabel: 'streak' },
    { id: 'leaderboards', label: '排行榜', sublabel: 'leaderboards' },
    { id: 'notifications', label: '推播提醒', sublabel: 'notifications' },
  ],
  links: [
    ...linksTo('revenue', 'component', ['subscriptions', 'ads', 'tests', 'purchases']),
    ...linksTo('subscriptions', 'component', ['payers', 'arpu']),
    ...linksTo('payers', 'component', ['new', 'renewal']),
    ...linksTo('arpu', 'component', ['plans']),
    { source: 'dau', target: 'new', kind: 'driver' },
    { source: 'dau', target: 'renewal', kind: 'driver' },
    { source: 'dau', target: 'ads', kind: 'driver' },
    ...linksTo('dau', 'component', ['staying', 'new-users', 'back-soon', 'back-late']),
    ...linksTo('staying', 'component', ['curr']),
    ...linksTo('curr', 'driver', ['streak', 'leaderboards', 'notifications']),
  ],
  footnote: '沒有公開的數字沒有值。',
}

const subscriptionNodes: MetricTreeSpec['nodes'] = [
  {
    id: 'mrr',
    label: 'Recurring revenue',
    sublabel: 'This month',
    value: 128_400,
    previous: 119_800,
    format: 'currency:USD',
  },
  { id: 'subscribers', label: 'Subscribers', sublabel: 'Today', value: 10_700, previous: 10_150 },
  {
    id: 'arpu',
    label: 'Revenue per user',
    sublabel: 'Per subscriber',
    value: 12,
    previous: 11.8,
    format: 'currency:USD',
  },
  { id: 'new', label: 'New subscribers', sublabel: 'Last 30 days', value: 1240, previous: 1110 },
  {
    id: 'churn',
    label: 'Churn',
    sublabel: 'Last 30 days',
    value: 0.064,
    previous: 0.058,
    format: 'percent',
    description: 'Subscribers who left, of those at the start.',
  },
  {
    id: 'yearly',
    label: 'Yearly plans',
    sublabel: 'Share of subscribers',
    value: 0.38,
    previous: 0.35,
    format: 'percent',
  },
  { id: 'trials', label: 'Trials', sublabel: 'Last 30 days', value: 5900, previous: 5320 },
  {
    id: 'conversion',
    label: 'Trial conversion',
    sublabel: 'Within 14 days',
    value: 0.21,
    previous: 0.209,
    format: 'percent',
  },
  {
    id: 'onboarding',
    label: 'Onboarding finished',
    sublabel: 'On the first day',
    value: 0.57,
    previous: 0.49,
    format: 'percent',
  },
  {
    id: 'support',
    label: 'First answer',
    sublabel: 'Median of support',
    value: 5400,
    previous: 7200,
    format: 'duration',
  },
]

const subscription: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'What makes and drives the recurring revenue',
  compareLabel: 'Last month',
  nodes: subscriptionNodes,
  links: [
    { source: 'subscribers', target: 'mrr', kind: 'component', label: '×' },
    { source: 'arpu', target: 'mrr', kind: 'component', label: '×' },
    ...linksTo('subscribers', 'component', ['new', 'churn']),
    ...linksTo('arpu', 'driver', ['yearly']),
    ...linksTo('new', 'component', ['trials', 'conversion']),
    { source: 'onboarding', target: 'conversion', kind: 'driver', label: '+0.6' },
    { source: 'onboarding', target: 'churn', kind: 'driver', label: '−0.4' },
    { source: 'support', target: 'churn', kind: 'driver' },
  ],
}

const without = (keys: (keyof MetricTreeSpec['nodes'][number])[]) =>
  subscriptionNodes.map(
    (node) =>
      Object.fromEntries(
        Object.entries(node).filter(([key]) => !(keys as string[]).includes(key)),
      ) as typeof node,
  )

/** Speed acts on a metric of each layer. */
const threeTargets: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'What speed moves',
  nodes: [
    { id: 'sales', label: 'Sales', sublabel: 'Last 7 days', value: 84_200, format: 'currency:USD' },
    { id: 'orders', label: 'Orders', value: 1403 },
    { id: 'basket', label: 'Order value', value: 60, format: 'currency:USD' },
    { id: 'visits', label: 'Visits', value: 41_800 },
    { id: 'rate', label: 'Conversion', value: 0.0336, format: 'percent' },
    { id: 'items', label: 'Items per order', value: 2.4 },
    { id: 'checkout', label: 'Checkouts finished', value: 0.62, format: 'percent' },
    {
      id: 'speed',
      label: 'Load time',
      sublabel: '95th percentile',
      value: 2.4,
      format: 'duration',
    },
    { id: 'images', label: 'Images', sublabel: 'Per page', value: 38 },
  ],
  links: [
    ...linksTo('sales', 'component', ['orders', 'basket']),
    ...linksTo('orders', 'component', ['visits', 'rate']),
    ...linksTo('basket', 'component', ['items']),
    ...linksTo('rate', 'component', ['checkout']),
    { source: 'speed', target: 'checkout', kind: 'driver', label: '−0.5' },
    { source: 'speed', target: 'visits', kind: 'driver', label: '−0.2' },
    { source: 'speed', target: 'basket', kind: 'driver', label: '−0.1' },
    { source: 'images', target: 'speed', kind: 'driver' },
  ],
}

const regions: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'What drives the sales of each region',
  format: 'currency:USD',
  nodes: [
    { id: 'all', label: 'All regions', sublabel: 'This year', value: 9_400_000 },
    ...Array.from({ length: 9 }, (_, index) => ({
      id: `r${index}`,
      label: `Region with a long name ${index + 1}`,
      sublabel: 'This year',
      value: 2_000_000 / (index + 1),
    })),
    { id: 'staff', label: 'Sales staff', sublabel: 'In all regions', value: 212, format: 'number' },
  ],
  links: [
    ...linksTo(
      'all',
      'component',
      Array.from({ length: 9 }, (_, index) => `r${index}`),
    ),
    ...[0, 1, 2, 5, 8].map((index) => ({
      source: 'staff',
      target: `r${index}`,
      kind: 'driver' as const,
    })),
  ],
}

const steps = ['Profit', 'Revenue', 'Orders', 'Visits', 'Clicks', 'Impressions']
const deep: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'One cause after the other',
  nodes: steps.map((id, index) => ({ id, sublabel: `Level ${index + 1}`, value: 10 ** index })),
  links: steps.slice(1).map((source, index) => ({
    source,
    target: steps[index]!,
    kind: index % 2 === 0 ? 'component' : 'driver',
  })),
}

const long: MetricTreeSpec = {
  type: 'metric-tree',
  title: 'Long names and numbers',
  compareLabel: 'The same quarter of the year before',
  nodes: [
    {
      id: 'gmv',
      label: '第四季所有地區與所有通路加總之後的商品交易總額',
      sublabel: '含稅，扣除退貨、折扣與跨境運費之後的金額',
      value: 1_284_000.5,
      previous: 1_190_400.25,
      format: 'currency:USD',
    },
    {
      id: 'events',
      label: 'Events of all signed-in people in every workspace',
      sublabel: 'Without those of our own staff and of automated tests',
      value: 1_234_567,
      previous: 9999,
    },
    { id: 'loss', label: 'Loss', value: -98_765.43, previous: -1, format: 'currency:TWD' },
    {
      id: 'huge',
      label: 'Bytes stored',
      value: 8.123e21,
      previous: 7.4e21,
      sublabel: 'Of all time',
    },
    { id: 'age', label: 'Age of an account', value: 31_449_600, format: 'duration' },
    { id: 'tiny', label: '錯誤率', value: 0.000_012_3, format: 'percent' },
  ],
  links: [
    ...linksTo('gmv', 'component', ['events', 'loss']),
    ...linksTo('events', 'driver', ['huge', 'age']),
    { source: 'tiny', target: 'loss', kind: 'driver', label: 'much stronger than thought' },
    { source: 'tiny', target: 'huge', kind: 'driver', label: '很強' },
  ],
}

/** Three levels of it. */
const small: MetricTreeSpec = {
  ...subscription,
  nodes: subscriptionNodes.filter(({ id }) =>
    ['mrr', 'subscribers', 'arpu', 'churn', 'yearly'].includes(id),
  ),
  links: [
    ...subscription.links.slice(0, 2),
    { source: 'churn', target: 'subscribers', kind: 'component' },
    { source: 'yearly', target: 'arpu', kind: 'driver' },
    { source: 'yearly', target: 'subscribers', kind: 'driver', label: '+0.2' },
  ],
}

/** Three have no target, and two act on each other. */
const wrong = {
  links: [
    { source: 'churn', target: 'yearly', kind: 'driver' },
    { source: 'yearly', target: 'churn', kind: 'driver' },
    { source: 'arpu', target: 'mrr', kind: 'part' },
  ],
}

export const metricTree: Story[] = [
  { name: 'Duolingo', chart: duolingo, width: 900 },
  { name: 'subscription app', chart: subscription, width: 900 },
  {
    name: 'with statuses',
    chart: {
      ...subscription,
      nodes: subscriptionNodes.map((node, index) => ({
        ...node,
        ...(index % 4 < 3 && { status: (['good', 'warning', 'bad'] as const)[index % 4] }),
      })),
    },
    width: 900,
  },
  { name: 'three targets on different layers', chart: threeTargets },
  { name: 'subscription app, to the right', chart: { ...subscription, direction: 'right' } },
  { name: 'many children', chart: regions, width: 1136 },
  { name: 'deep', chart: deep },
  { name: 'long names and numbers', chart: long },
  { name: 'without sublabels', chart: { ...subscription, nodes: without(['sublabel']) } },
  {
    name: 'without numbers, to the right',
    chart: {
      ...subscription,
      direction: 'right',
      nodes: without(['value', 'previous', 'format', 'sublabel']),
    },
  },
  {
    name: 'without numbers',
    chart: { ...subscription, nodes: without(['value', 'previous', 'format', 'sublabel']) },
  },
  { name: 'lower than it needs', chart: { ...duolingo, height: 300 } },
  ...states(small, ['nodes', 'links'], wrong),
]
