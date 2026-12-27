/** @jsxImportSource @solidjs/web */
/* What compiles, and what does not. Checked by tsc. */
import type { ChartSpec } from '../src/index.ts'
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
} from '../src/solid/index.ts'

const x = ['a', 'b']
const series = [{ name: 's', values: [1, null] }]
const spec = { type: 'number', value: 1 } as ChartSpec
const props: ChartProps = { type: 'line', x: [], series: [], onSelect: ({ value }) => value }
const own: LineChartProps = { x: [], series: [], class: ['a', { b: true }] }
const wrong = { type: 'line' as const, x: [1], series: [{ name: 's', values: ['1'] }] }
const onSelect = ({ series, value }: Selection) => `${series}: ${value}`
const onText = (text: string) => text

export const right = (
  <ChartProvider locale="de" theme={{ color1: '#fff' }} mode="dark" text={{ help: 'Hilfe' }}>
    <LineChart
      title="T"
      x={x}
      series={series}
      cumulative
      xFormat="date"
      class="wide"
      actions={<button type="button">Menu</button>}
      onSelect={onSelect}
    />
    <Chart {...spec} />
    <BarChart
      x={x}
      series={series}
      stacked
      legend={false}
      onSelect={({ value }) => value?.toFixed()}
    />
    <Chart {...spec} loading error={null} />
    <Chart {...props} />
    <LineChart {...own} />
    <Chart
      type="pie"
      parts={[{ label: 'a', value: 1 }]}
      onSelect={(part: PartSelection) => part.label}
    />
    <PieChart parts={[{ label: 'a', value: 1 }]} onSelect={({ label }) => label} />
  </ChartProvider>
)

export const wrongs = [
  // @ts-expect-error
  <LineChart series={series} />,
  // @ts-expect-error
  <LineChart x="a" series={series} />,
  // @ts-expect-error
  <LineChart x={x} series={[{ name: 's', values: ['1'] }]} />,
  // @ts-expect-error
  <LineChart x={x} series={series} stacked />,
  // @ts-expect-error
  <LineChart x={x} series={series} format="usd" />,
  // @ts-expect-error
  <LineChart x={x} series={series} height="320" />,
  // @ts-expect-error
  <LineChart x={x} series={series} onSelect={onText} />,
  // @ts-expect-error
  <LineChart x={x} series={series} onClick={() => {}} />,
  // @ts-expect-error
  <LineChart x={x} series={series} menu={undefined} />,
  // @ts-expect-error
  <NumberChart value={1} onSelect={onText} />,
  // @ts-expect-error
  <Chart type="gauge" value={1} />,
  // @ts-expect-error
  <Chart type="pie" x={x} series={series} />,
  // @ts-expect-error
  <Chart {...wrong} />,
  // @ts-expect-error
  <HeatmapChart x={x} y={x} values={[1]} />,
  // @ts-expect-error
  <ChartProvider theme={{ color9: '#fff' }} />,
  // @ts-expect-error
  <ChartProvider mode="night" />,
  // @ts-expect-error
  <LineChart x={x} series={series} theme="ocean" />,
]
