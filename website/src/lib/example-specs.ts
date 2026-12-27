// For tests.
import { readdirSync, readFileSync } from 'node:fs'
import type { ChartSpec } from '../../../src/schema/index.ts'

const folder = 'content/docs/charts'

/** Every example of the docs, and one with texts that mean something in templates. */
export const exampleSpecs: ChartSpec[] = [
  ...readdirSync(folder).flatMap((file) =>
    [...readFileSync(`${folder}/${file}`, 'utf8').matchAll(/```json chart\n(.*?)```/gs)].map(
      ([, json]) => JSON.parse(json!) as ChartSpec,
    ),
  ),
  {
    type: 'line',
    title: `"a" & 'b' &lt; <c> {d}`,
    description: '{d} {{e}}',
    x: [`"a" & 'b' &lt; <c> {d} \\n`],
    series: [],
  },
]
