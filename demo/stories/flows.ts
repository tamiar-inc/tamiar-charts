import type { FunnelFlowSpec, SankeySpec } from '../../src/schema/index.ts'
import { states, type Story } from '../story.ts'

const visits: SankeySpec = {
  type: 'sankey',
  title: 'Paths from the home page',
  nodes: [
    { id: '1:/', label: '/', value: 9200, stopped: 2100 },
    { id: '2:/pricing', label: '/pricing', stopped: 900 },
    { id: '2:/docs', label: '/docs', stopped: 1300 },
    { id: '2:other', label: 'Other', other: true, stopped: 400 },
    { id: '3:/signup', label: '/signup' },
    { id: '3:/docs/api', label: '/docs/api' },
    { id: '3:/', label: '/' },
    { id: '3:other', label: 'Other', other: true },
  ],
  links: [
    { source: '1:/', target: '2:/pricing', value: 3400 },
    { source: '1:/', target: '2:/docs', value: 2600 },
    { source: '1:/', target: '2:other', value: 1100 },
    { source: '2:/pricing', target: '3:/signup', value: 1650 },
    { source: '2:/pricing', target: '3:/', value: 520 },
    { source: '2:/pricing', target: '3:other', value: 330 },
    { source: '2:/docs', target: '3:/docs/api', value: 910 },
    { source: '2:/docs', target: '3:/signup', value: 240 },
    { source: '2:/docs', target: '3:other', value: 150 },
    { source: '2:other', target: '3:/', value: 480 },
    { source: '2:other', target: '3:/signup', value: 220 },
  ],
}

/** Five levels of six pages, where each page leads to a few of the next level. */
const deep: SankeySpec = {
  type: 'sankey',
  title: 'Paths over five pages',
  nodes: Array.from({ length: 30 }, (_, index) => ({
    id: `${index}`,
    label: `/section-${index % 6}/page`,
  })),
  links: Array.from({ length: 24 }, (_, index) =>
    [0, 1, 3].map((step) => ({
      source: `${index}`,
      target: `${(Math.floor(index / 6) + 1) * 6 + ((index + step) % 6)}`,
      value: 40 + ((index * 37 + step * 91) % 400),
    })),
  ).flat(),
}

const wrong = {
  links: [
    { source: '1:/', target: '2:/pricing', value: 9400 },
    { source: '2:/pricing', target: '1:/', value: 20 },
    { source: '2:/pricing', target: '/checkout', value: 20 },
  ],
}

export const sankey: Story[] = [
  { name: 'three pages', chart: visits },
  { name: 'five pages', chart: deep },
  {
    name: 'links over a level',
    chart: {
      type: 'sankey',
      title: 'Ways to an order',
      nodes: [{ id: 'Home' }, { id: 'Search' }, { id: 'Product' }, { id: 'Order' }],
      links: [
        { source: 'Home', target: 'Search', value: 500 },
        { source: 'Search', target: 'Product', value: 420 },
        { source: 'Home', target: 'Product', value: 260 },
        { source: 'Product', target: 'Order', value: 180 },
        { source: 'Home', target: 'Order', value: 90 },
      ],
    },
  },
  {
    name: 'narrow, long labels, huge',
    width: 280,
    chart: {
      type: 'sankey',
      title: 'From the campaign to the subscription',
      nodes: [
        { id: 'a', label: '/campaigns/2026/spring/landing-page' },
        { id: 'b', label: '/products/subscriptions/compare-all-plans' },
        { id: 'c', label: '/checkout/subscription/confirm' },
      ],
      links: [
        { source: 'a', target: 'b', value: 4_200_000_000 },
        { source: 'b', target: 'c', value: 310_000_000 },
      ],
    },
  },
  ...states(visits, ['nodes', 'links'], wrong),
]

const checkout: FunnelFlowSpec = {
  type: 'funnel-flow',
  title: 'From the product to the order',
  nodes: [
    { id: 'search', label: 'Search', value: 3100 },
    { id: 'ad', label: 'Ad', value: 1700 },
    { id: 'product', label: 'Product page', value: 5200, step: 1, stopped: 1500 },
    { id: 'reviews', label: 'Reviews', value: 1300, stopped: 400 },
    { id: 'shipping', label: 'Shipping costs', value: 700, stopped: 450 },
    { id: 'cart', label: 'Cart', value: 2850, step: 2, stopped: 900 },
    { id: 'login', label: 'Login', value: 640, stopped: 300 },
    { id: 'order', label: 'Order', value: 1650, step: 3 },
  ],
  links: [
    { source: 'search', target: 'product', value: 3100 },
    { source: 'ad', target: 'product', value: 1700 },
    { source: 'product', target: 'cart', value: 1700 },
    { source: 'product', target: 'reviews', value: 1300 },
    { source: 'product', target: 'shipping', value: 700 },
    { source: 'reviews', target: 'cart', value: 900 },
    { source: 'shipping', target: 'cart', value: 250 },
    { source: 'cart', target: 'order', value: 1310 },
    { source: 'cart', target: 'login', value: 640 },
    { source: 'login', target: 'order', value: 340 },
  ],
}

export const funnelFlow: Story[] = [
  { name: 'steps and paths', chart: checkout, width: 900 },
  { name: 'in a column', chart: checkout },
  {
    name: 'a step that no link leads to',
    chart: {
      type: 'funnel-flow',
      title: 'Trial to paid',
      nodes: [
        { id: 'trial', label: 'Started trial', value: 900, step: 1 },
        { id: 'invite', label: 'Invited a colleague', value: 240 },
        { id: 'project', label: 'Created a project', value: 610, step: 2 },
        { id: 'paid', label: 'Paid', value: 180, step: 3 },
      ],
      links: [
        { source: 'trial', target: 'invite', value: 240 },
        { source: 'trial', target: 'project', value: 370 },
        { source: 'invite', target: 'project', value: 240 },
      ],
    },
  },
  {
    name: 'only steps, long labels',
    chart: {
      type: 'funnel-flow',
      title: 'Onboarding',
      nodes: [
        { id: '1', label: 'Created a workspace with a name', value: 900, step: 1, stopped: 310 },
        { id: '2', label: 'Invited a colleague', value: 590, step: 2, stopped: 560 },
        { id: '3', label: 'Upgraded to a paid plan', value: 30, step: 3 },
      ],
      links: [
        { source: '1', target: '2', value: 590 },
        { source: '2', target: '3', value: 30 },
      ],
    },
  },
  ...states(checkout, ['nodes', 'links'], {
    nodes: [
      { id: 'cart', value: 10, step: 1 },
      { id: 'order', value: 12, step: 3 },
    ],
    links: [{ source: 'cart', target: 'order', value: 12 }],
  }),
]
