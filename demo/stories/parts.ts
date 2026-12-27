import type { FunnelSpec, MapSpec, PieSpec } from '../../src/schema/index.ts'
import { states, type Story } from '../story.ts'

type Parts = Omit<PieSpec, 'type'>

const channels: Parts = {
  title: 'Signups by channel',
  parts: [
    { label: 'Search', value: 4120 },
    { label: 'Direct', value: 2710 },
    { label: 'Referral', value: 1430 },
    { label: 'Ads', value: 880 },
    { label: 'Other', value: 310, other: true },
  ],
}

const cases: [name: string, parts: Parts, width?: number][] = [
  ['parts', channels],
  [
    'part of a total',
    {
      title: 'Revenue of the three largest customers',
      format: 'currency:USD',
      total: 182_000,
      parts: [
        { label: 'Acme', value: 41_500 },
        { label: 'Globex', value: 22_100 },
        { label: 'Initech', value: 9800 },
      ],
    },
  ],
  [
    'overlapping',
    {
      title: 'Features used by active people',
      total: 5200,
      additive: false,
      parts: [
        { label: 'Reports', value: 4100 },
        { label: 'Alerts', value: 2650 },
        { label: 'Export', value: 940 },
      ],
    },
  ],
  [
    'overlapping, no total',
    {
      title: 'Devices',
      additive: false,
      parts: [
        { label: 'Desktop', value: 3100 },
        { label: 'Mobile', value: 2800 },
      ],
    },
  ],
  [
    'many small parts',
    {
      title: 'Sessions by browser',
      parts: ['Chrome', 'Safari', 'Edge', 'Firefox', 'Samsung', 'Opera', 'Brave', 'Vivaldi'].map(
        (label, index) => ({ label, value: Math.round(9000 / (index + 1) ** 3) }),
      ),
    },
  ],
  [
    'twenty parts',
    {
      title: 'Sessions by city',
      parts: Array.from({ length: 20 }, (_, index) => ({
        label: `City ${index + 1}`,
        value: 900 - index * 40,
      })),
    },
  ],
  [
    'long labels, huge',
    {
      title: 'Events by the feature they came from, over the lifetime of the workspace',
      format: 'compact',
      parts: [
        { label: 'Checkout with saved payment method and one-click confirmation', value: 4.2e12 },
        { label: 'Checkout as guest without an account', value: 2.9e12 },
        { label: 'Checkout after an invitation from a colleague', value: 1.1e12 },
      ],
    },
  ],
  ['one part', { title: 'Plan', parts: [{ label: 'Free', value: 12 }] }],
  [
    'all zero',
    {
      title: 'Refunds by reason',
      parts: [
        { label: 'Late', value: 0 },
        { label: 'Broken', value: 0 },
      ],
    },
  ],
]

const partStories = (type: 'pie' | 'donut' | 'proportion'): Story[] => [
  ...cases.map(([name, parts]): Story => ({ name, chart: { type, ...parts } })),
  { name: 'narrow, long labels', chart: { type, ...cases[6]![1] }, width: 280 },
  { name: 'narrow, overlapping', chart: { type, ...cases[2]![1] }, width: 280 },
  ...states({ type, ...channels }, ['parts'], {
    parts: [
      { label: 'Gains', value: 20 },
      { label: 'Losses', value: -4 },
    ],
  }),
]

export const pie = partStories('pie')
export const donut = partStories('donut')
export const proportion = partStories('proportion')

const checkout: FunnelSpec = {
  type: 'funnel',
  title: 'Checkout in the last 30 days',
  steps: [
    { label: 'Product page', value: 12_400 },
    { label: 'Cart', value: 5310 },
    { label: 'Payment', value: 3020 },
    { label: 'Order', value: 2480 },
  ],
}

export const funnel: Story[] = [
  { name: 'four steps', chart: checkout },
  { name: 'down', chart: { ...checkout, direction: 'down' } },
  {
    name: 'ten steps',
    chart: {
      type: 'funnel',
      title: 'Onboarding',
      steps: Array.from({ length: 10 }, (_, index) => ({
        label: `Screen ${index + 1}`,
        value: Math.round(8000 * 0.8 ** index),
      })),
    },
  },
  {
    name: 'low',
    chart: { ...checkout, height: 160 },
  },
  {
    name: 'long labels, huge',
    width: 280,
    chart: {
      type: 'funnel',
      title: 'From the first visit of the pricing page to a paid subscription',
      steps: [
        { label: 'Opened the pricing page after a campaign', value: 4_210_000_000 },
        { label: 'Started a trial without a credit card', value: 390_000_000 },
        { label: 'Subscribed to any paid plan', value: 1_200_000 },
      ],
    },
  },
  {
    name: 'nobody',
    chart: {
      type: 'funnel',
      title: 'Beta',
      steps: [
        { label: 'Invited', value: 0 },
        { label: 'Joined', value: 0 },
      ],
    },
  },
  ...states(checkout, ['steps'], {
    steps: [
      { label: 'Cart', value: 10 },
      { label: 'Order', value: 12 },
    ],
  }),
]

const signups: MapSpec = {
  type: 'map',
  title: 'Signups by country',
  parts: [
    { label: 'TW', value: 4210 },
    { label: 'US', value: 3120 },
    { label: 'JP', value: 1890 },
    { label: 'DE', value: 920 },
    { label: 'FR', value: 610 },
    { label: 'BR', value: 480 },
    { label: 'SG', value: 450 },
    { label: 'AU', value: 300 },
    { label: 'IN', value: 120 },
    { label: 'ZA', value: 12 },
  ],
}

export const map: Story[] = [
  { name: 'countries', chart: signups },
  {
    name: 'not on the map, negative',
    chart: {
      type: 'map',
      title: 'Change of the revenue',
      format: 'currency:USD',
      parts: [
        { label: 'US', value: 12_000 },
        { label: 'CN', value: -8400 },
        { label: 'RU', value: -2100 },
        { label: 'HK', value: 3900 },
        { label: 'AQ', value: 12 },
        { label: 'Unknown', value: 640, other: true },
      ],
    },
  },
  {
    name: 'far from zero, percent',
    chart: {
      type: 'map',
      title: 'Uptime by region',
      format: 'percent',
      parts: ['CA', 'MX', 'AR', 'GB', 'ES', 'IT', 'PL', 'KR', 'ID', 'NZ', 'EG', 'KE'].map(
        (label, index) => ({ label, value: 0.99 + ((index * 7) % 10) / 1100 }),
      ),
    },
  },
  ...states(signups, ['parts'], {
    parts: [
      { label: 'Taiwan', value: 4 },
      { label: 'UK', value: 4 },
    ],
  }),
]
