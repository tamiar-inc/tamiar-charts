import { type ComponentGroup, defineComponent, type DefinedComponent } from '@openuidev/react-lang'
import * as z from 'zod'
import { type ChartType, specSchemas } from '../schema/specs.ts'
import { arrangeTypes, callOf, nameOf, positionalProps } from './arrange.ts'
import { chartCalls, ProgramChart } from './chart-renderer.tsx'
import { notesFor } from './notes.ts'

export type ChartComponents = {
  components: DefinedComponent[]
  /** Explains them in the prompt. */
  componentGroup: ComponentGroup
}

const allTypes = Object.keys(specSchemas) as ChartType[]

/** Charts as components of an OpenUI library; the fewer types, the shorter the prompt. */
export function defineCharts(types: readonly ChartType[] = allTypes): ChartComponents {
  const shapes = arrangeTypes(types)
  const components = types.map((type) => {
    const name = nameOf(type)
    const component = defineComponent({
      name,
      description: specSchemas[type].description ?? '',
      props: z.object(shapes[type]!),
      component: ({ props }) => <ProgramChart type={type} id={props.title} />,
    })
    const call = { type, name, props: positionalProps(type), signature: callOf(type) }
    chartCalls.set(component.component, call)
    return component
  })
  return {
    components,
    componentGroup: {
      name: 'Charts',
      components: types.map(nameOf),
      notes: notesFor(types),
    },
  }
}
