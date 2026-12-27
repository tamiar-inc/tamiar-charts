import type { ChartModel, Context, Drawing, Kind } from '../src/charts/plotted-chart.ts'
import type { Mark } from '../src/core/marks.ts'
import type { Props } from '../src/core/read.ts'
import { defaultText } from '../src/core/text.ts'

export const measure = (text: string): number => text.length * 6

export const context: Context = { locale: 'en-US', text: defaultText, loading: false }

/** What a type makes of a spec that has nothing wrong. */
export function draw<Model extends ChartModel<Selection>, Selection>(
  kind: Kind<Model, Selection>,
  spec: object,
  width = 600,
  height = 300,
  given = context,
): { model: Model; drawing: Drawing } {
  const { model, issues } = kind.read(spec as Props, given)
  if (issues.length > 0) throw new Error(JSON.stringify(issues))
  return { model, drawing: kind.layout(model, { width, height }, measure, given) }
}

export const only = <Type extends Mark['kind']>(marks: Mark[], kind: Type) =>
  marks.filter((mark): mark is Extract<Mark, { kind: Type }> => mark.kind === kind)
