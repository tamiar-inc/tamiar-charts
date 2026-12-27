import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { compile, type VNode } from 'vue'
import type { ChartSpec } from '../../../src/schema/index.ts'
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
  const folder = 'content/docs/charts'
  const specs = readdirSync(folder).flatMap((file) =>
    [...readFileSync(`${folder}/${file}`, 'utf8').matchAll(/```json chart\n(.*?)```/gs)].map(
      ([, json]) => JSON.parse(json!) as ChartSpec,
    ),
  )
  expect(specs.length).toBeGreaterThan(23)
  const quoted = {
    type: 'line',
    title: `"a" & 'b' &lt; <c>`,
    x: [`"a" & 'b' &lt; <c>`],
    series: [],
  }
  for (const { type, ...props } of [...specs, quoted as unknown as ChartSpec]) {
    const code = await toVue({ type, ...props } as ChartSpec)
    expect(code).toContain(`import { ${componentName(type)} } from '@tamiar/charts/vue'`)
    expect(read(code)).toEqual({ component: componentName(type), props })
  }
})
