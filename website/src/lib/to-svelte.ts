// Build time only.
import { format } from 'oxfmt'
import type { ChartSpec } from '../../../src/schema/index.ts'
import { componentName, tagOf } from './to-jsx.ts'

/** The code that draws a spec in Svelte. */
export async function toSvelte(spec: ChartSpec): Promise<string> {
  const source = `<script>
import { ${componentName(spec.type)} } from '@tamiar/charts/svelte'
</script>

${tagOf(spec)}`
  const { code, errors } = await format('example.svelte', source, {
    singleQuote: true,
    semi: false,
    printWidth: 80,
  })
  if (errors.length > 0) throw new Error(`${errors[0]!.message}\n${source}`)
  return code.trimEnd()
}
