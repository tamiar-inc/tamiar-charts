export type { Issue } from '../core/issue.ts'
export { jsonSchema } from './json-schema.ts'
export {
  type AreaSpec,
  type BarSpec,
  type ChartSpec,
  type ChartType,
  chartSchema,
  type BoxSpec,
  type DonutSpec,
  type FunnelSpec,
  type HistogramSpec,
  type LifecycleSpec,
  type LineSpec,
  type NumberSpec,
  type PieSpec,
  type ProportionSpec,
  type ScatterSpec,
  type SlopeSpec,
  type StickinessSpec,
  specSchemas,
} from './specs.ts'
export { validate, type Validation } from './validate.ts'
