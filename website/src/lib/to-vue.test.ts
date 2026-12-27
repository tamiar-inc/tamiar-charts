import { expect, test } from 'bun:test'
import { compile, type VNode } from 'vue'
import { exampleSpecs } from './example-specs.ts'
import { componentName } from './to-jsx.ts'
import { toVue } from './to-vue.ts'

/** What Vue makes of the code. */
function read(code: string): object {
  const template = /<template>(.*)<\/template>/s.exec(code)![1]!
  // So that it needs no component of that name.
  const render = compile(template, { isCustomElement: () => true })
  const vnode = (render as (context: object, cache: []) => VNode)({}, [])
  const props = Object.entries(vnode.props ?? {}).map(([key, value]) => [
    key.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase()),
    value === '' ? true : value,
  ])
  return { component: vnode.type, props: Object.fromEntries(props) }
}

test('every example has the code of its spec', async () => {
  expect(exampleSpecs.length).toBeGreaterThan(24)
  for (const spec of exampleSpecs) {
    const { type, ...props } = spec
    const code = await toVue(spec)
    expect(code).toContain(`import { ${componentName(type)} } from '@tamiar/charts/vue'`)
    expect(read(code)).toEqual({ component: componentName(type), props })
  }
})
