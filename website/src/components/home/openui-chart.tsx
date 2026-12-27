import { ChartRenderer } from '@tamiar/charts/openui'
import { createDemoLibrary } from '../../../../demo/openui/library.tsx'

const library = createDemoLibrary()

export function OpenUIChart(props: { response: string; isStreaming: boolean }) {
  return <ChartRenderer library={library} {...props} />
}
