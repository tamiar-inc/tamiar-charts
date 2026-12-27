import { createLibrary, defineComponent } from '@openuidev/react-lang'
import * as z from 'zod'
import { type ChartType, defineCharts } from '../../src/openui/index.ts'

const Text = defineComponent({
  name: 'Text',
  description: 'A paragraph',
  props: z.object({ text: z.string() }),
  component: ({ props }) => <p>{props.text}</p>,
})

/** The library of an app with a text, a column, and charts. */
export function createDemoLibrary(types?: readonly ChartType[]) {
  const { components, componentGroup } = defineCharts(types)
  const Stack = defineComponent({
    name: 'Stack',
    description: 'A column',
    props: z.object({
      children: z.array(z.union([Text.ref, ...components.map(({ ref }) => ref)])),
    }),
    component: ({ props, renderNode }) => <div className="stack">{renderNode(props.children)}</div>,
  })
  return createLibrary({
    root: 'Stack',
    components: [Stack, Text, ...components],
    componentGroups: [componentGroup],
  })
}
