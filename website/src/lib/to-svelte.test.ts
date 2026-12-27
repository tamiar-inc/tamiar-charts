import { expect, test } from 'bun:test'
import { type AST, parse } from 'svelte/compiler'
import { exampleSpecs } from './example-specs.ts'
import { componentName } from './to-jsx.ts'
import { toSvelte } from './to-svelte.ts'

/** What Svelte makes of the code. */
function read(code: string): object {
  const { fragment } = parse(code, { modern: true })
  const tags = fragment.nodes.filter((node): node is AST.Component => node.type === 'Component')
  const props = tags[0]!.attributes.map((attribute) => {
    const { name, value } = attribute as AST.Attribute
    if (value === true) return [name, true]
    const [part] = [value].flat()
    if (part!.type === 'Text') return [name, part!.data]
    const { start, end } = part!.expression as unknown as { start: number; end: number }
    return [name, new Function(`return (${code.slice(start, end)})`)()]
  })
  return { components: tags.map(({ name }) => name), props: Object.fromEntries(props) }
}

test('every example has the code of its spec', async () => {
  for (const spec of exampleSpecs) {
    const { type, ...props } = spec
    const code = await toSvelte(spec)
    expect(code).toContain(`import { ${componentName(type)} } from '@tamiar/charts/svelte'`)
    expect(read(code)).toEqual({ components: [componentName(type)], props })
  }
})
