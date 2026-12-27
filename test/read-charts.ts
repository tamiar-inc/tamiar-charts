import { createDemoLibrary } from '../demo/openui/library.tsx'
import { chartCalls } from '../src/openui/chart-renderer.tsx'
import { readProgram } from '../src/openui/program.ts'

const { components } = createDemoLibrary()

export const read = (source: string, isStreaming = false) =>
  readProgram(source, isStreaming, (name) => chartCalls.get(components[name]?.component ?? {}))

export const readCharts = (source: string, isStreaming = false) => [
  ...read(source, isStreaming).charts.values(),
]

/** Numbers and texts by their place. */
export function* leaves(value: unknown, path = ''): Generator<[string, unknown]> {
  if (typeof value !== 'object' || value === null) yield [path, value]
  else for (const [key, item] of Object.entries(value)) yield* leaves(item, `${path}/${key}`)
}
