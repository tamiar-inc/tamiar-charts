import type { ChartProps } from '../index.ts'

type OfAnyType<Props> = Props extends unknown ? keyof Props : never

/** Without a default, Vue makes a boolean that is not given false. */
const flag = { type: Boolean, default: undefined }

/** The props of all types. Vue has to know them for `<BarChart stacked x-label="Day" />`. */
export const chartProps: Record<OfAnyType<ChartProps>, typeof flag | null> = {
  bins: null,
  boxes: null,
  className: null,
  colors: null,
  columns: null,
  compareLabel: null,
  cumulative: flag,
  description: null,
  direction: null,
  error: null,
  footnote: null,
  format: null,
  height: null,
  horizontal: flag,
  incomplete: null,
  interval: null,
  legend: flag,
  links: null,
  loading: flag,
  locale: null,
  mode: null,
  nodes: null,
  onSelect: null,
  parts: null,
  previous: null,
  references: null,
  rows: null,
  series: null,
  sizeFormat: null,
  sizeLabel: null,
  stacked: flag,
  steps: null,
  theme: null,
  title: null,
  total: null,
  trend: null,
  type: null,
  value: null,
  values: null,
  x: null,
  xFormat: null,
  xLabel: null,
  y: null,
  yLabel: null,
}
