export type { Issue } from '../core/issue.ts'
export { jsonSchema } from './json-schema.ts'
export {
  type AreaSpec,
  type BarSpec,
  type ChartSpec,
  type ChartType,
  chartSchema,
  type DonutSpec,
  type FunnelSpec,
  type LifecycleSpec,
  type LineSpec,
  type NumberSpec,
  type PieSpec,
  type ProportionSpec,
  type SlopeSpec,
  type StickinessSpec,
  specSchemas,
} from './specs.ts'
export { validate, type Validation } from './validate.ts'
