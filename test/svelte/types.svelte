<!-- What compiles, and what does not. Checked by svelte-check. -->
<script lang="ts">
  import type { ChartSpec } from '../../src/index.ts'
  import {
    BarChart,
    Chart,
    ChartProvider,
    type ChartProps,
    HeatmapChart,
    LineChart,
    type LineChartProps,
    NumberChart,
    type PartSelection,
    PieChart,
    type Selection,
  } from '../../src/svelte/index.ts'

  const x = $state(['a', 'b'])
  const series = $state([{ name: 's', values: [1, null] }])
  const spec: ChartSpec = $state({ type: 'number', value: 1 })
  const props: ChartProps = { type: 'line', x: [], series: [], onselect: ({ value }) => value }
  const own: LineChartProps = { x: [], series: [], class: ['a', { b: true }] }
  const onselect = ({ series, value }: Selection) => `${series}: ${value}`
  // @ts-expect-error
  const withoutX: LineChartProps = { series: [] }
  const wrong = { type: 'line' as const, x: [1], series: [{ name: 's', values: ['1'] }] }
  // @ts-expect-error
  const wrongSpec: ChartProps = wrong
  const onText = (text: string) => text
</script>

<ChartProvider locale="de" theme={{ color1: '#fff' }} mode="dark" text={{ help: 'Hilfe' }}>
  <LineChart title="T" {x} {series} cumulative xFormat="date" class="wide" {onselect}>
    {#snippet actions()}<button type="button">Menu</button>{/snippet}
  </LineChart>
  <Chart {...spec} />
  <BarChart {x} {series} stacked legend={false} onselect={({ value }) => value?.toFixed()} />
  <Chart {...spec} loading error={null} />
  <Chart {...props} />
  <LineChart {...own} />
  <Chart
    type="pie"
    parts={[{ label: 'a', value: 1 }]}
    onselect={(part: PartSelection) => part.label}
  />
  <PieChart parts={[{ label: 'a', value: 1 }]} onselect={({ label }) => label} />
</ChartProvider>
<LineChart {...withoutX} />
<Chart {...wrongSpec} />

<LineChart
  {series}
  // @ts-expect-error
  x="a"
/>
<LineChart
  {x}
  // @ts-expect-error
  series={[{ name: 's', values: ['1'] }]}
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  stacked
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  format="usd"
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  height="320"
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  menu={undefined}
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  onselect={onText}
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  onSelect={onselect}
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  onclick={() => {}}
/>
<LineChart
  {x}
  {series}
  // @ts-expect-error
  theme="ocean"
/>
<NumberChart
  value={1}
  // @ts-expect-error
  onselect={onText}
/>
<Chart
  value={1}
  // @ts-expect-error
  type="gauge"
/>
<Chart
  type="pie"
  // @ts-expect-error
  steps={[]}
/>
<HeatmapChart
  {x}
  y={x}
  // @ts-expect-error
  values={[1]}
/>
<ChartProvider
  // @ts-expect-error
  theme={{ color9: '#fff' }}
/>
<ChartProvider
  // @ts-expect-error
  mode="night"
/>
