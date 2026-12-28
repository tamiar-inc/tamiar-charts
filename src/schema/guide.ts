import { type ChartType, specSchemas } from './specs.ts'

/** What goes wrong most often when a model writes charts. */
export const chartRules: readonly string[] = [
  'All series of a chart have one unit. Use two charts for revenue and orders.',
  'Units belong in format, xFormat and sizeFormat, not only in labels: duration for seconds, percent for shares.',
  'Dates are ISO strings: "2026-01", "2026-01-31" or "2026-01-31T10:00Z". Years are numbers: 2026, in a table with the format year.',
  'A value that is missing is null, never 0. Do not leave out its x.',
  'Funnels, funnel flows and retention take counts of people. Conversion and shares are computed.',
]

/** When to use which type, as text for a prompt. */
export function chartGuide(
  types: readonly ChartType[] = Object.keys(specSchemas) as ChartType[],
): string {
  return [
    ...types.map((type) => `- ${type}: ${specSchemas[type].description}`),
    '',
    ...chartRules.map((rule) => `- ${rule}`),
  ].join('\n')
}
