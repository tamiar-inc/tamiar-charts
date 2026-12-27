// Build time only.
import { format } from 'oxfmt'
import type { ChartSpec } from '../../../src/schema/index.ts'

/** `retention-curve` → `RetentionCurveChart` */
export const componentName = (type: string): string =>
  `${type.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())}Chart`

/** The tag of a chart, as React and Svelte write it. */
export function tagOf({ type, ...props }: ChartSpec): string {
  const attributes = Object.entries(props).map(([key, value]) => {
    if (value === true) return key
    const isPlain = typeof value === 'string' && !/["\\&{]/.test(value)
    return isPlain ? `${key}="${value}"` : `${key}={${JSON.stringify(value)}}`
  })
  return `<${componentName(type)} ${attributes.join(' ')} />`
}

/** The code that draws a spec in a framework with JSX. */
export async function toJsx(spec: ChartSpec, framework: 'react' | 'solid'): Promise<string> {
  const source = `import { ${componentName(spec.type)} } from '@tamiar/charts/${framework}'\n\n${tagOf(spec)}`
  const { code, errors } = await format('example.tsx', source, {
    singleQuote: true,
    printWidth: 80,
  })
  if (errors.length > 0) throw new Error(`${errors[0]!.message}\n${source}`)
  return code.trimEnd().replaceAll(/;$/gm, '')
}
