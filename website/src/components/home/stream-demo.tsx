import { trimPartialSpec } from '@tamiar/charts'
import type { ChartSpec } from '@tamiar/charts/schema'
import { RotateCwIcon } from 'lucide-react'
import { lazy, type ReactNode, Suspense, useState } from 'react'
import { LiveChart } from '@/components/live-chart'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs'
import { parsePartialJson } from '../../../../demo/partial-json.ts'
import { useStreamedText } from './use-streamed-text'

// The text is there before OpenUI is loaded.
const OpenUIChart = lazy(() =>
  import('./openui-chart').then((module) => ({ default: module.OpenUIChart })),
)

type StreamDemoProps = {
  spec: ChartSpec
  /** The same chart in OpenUI Lang. */
  program: string
}

type Format = {
  write: (chart: StreamDemoProps) => string
  draw: (written: string, isStreaming: boolean, spec: ChartSpec) => ReactNode
}

/** The ways a model can write a chart, and what draws the text that is there so far. */
const formats = {
  OpenUI: {
    write: ({ program }) => program,
    draw: (written, isStreaming) => (
      <Suspense>
        <OpenUIChart response={written} isStreaming={isStreaming} />
      </Suspense>
    ),
  },
  JSON: {
    write: ({ spec }) => JSON.stringify(spec, null, 2),
    draw: (written, isStreaming, spec) => (
      <LiveChart
        spec={isStreaming ? readPartialSpec(written, spec.type) : spec}
        loading={isStreaming}
      />
    ),
  },
} satisfies Record<string, Format>

type FormatName = keyof typeof formats

/** With its type from the start, so that the placeholder is that of the chart. */
const readPartialSpec = (written: string, type: ChartSpec['type']) =>
  ({ ...trimPartialSpec((parsePartialJson(written) ?? {}) as ChartSpec), type }) as ChartSpec

/** A chart as a model writes it, next to its text. */
export function StreamDemo(chart: StreamDemoProps) {
  const [format, setFormat] = useState<FormatName>('OpenUI')
  const { write, draw }: Format = formats[format]
  const { written, isStreaming, scroller, rewrite, autoplay } = useStreamedText<HTMLDivElement>(
    write(chart),
  )

  return (
    <div className="bg-card grid overflow-hidden rounded-2xl border lg:grid-cols-[2fr_3fr]">
      <Tabs
        value={format}
        onValueChange={(name) => {
          setFormat(name as FormatName)
          autoplay()
        }}
        className="relative h-64 min-w-0 gap-0 border-b lg:h-96 lg:border-e lg:border-b-0"
      >
        <TabsList size="sm" aria-label="Format of the text" className="mx-5 mt-4">
          {Object.keys(formats).map((name) => (
            <TabsTab key={name} value={name}>
              {name}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanel
          value={format}
          ref={scroller}
          render={<pre />}
          className="text-muted-foreground focus-visible:ring-ring min-h-0 overflow-auto px-5 pt-4 pb-12 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap focus-visible:ring-2 focus-visible:ring-inset"
        >
          {written}
        </TabsPanel>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Write it again"
          title="Write it again"
          className="absolute end-3 bottom-3"
          onClick={rewrite}
        >
          <RotateCwIcon />
        </Button>
      </Tabs>
      <div className="min-h-96 min-w-0 p-5 [&_.tc]:min-h-86!">
        {draw(written, isStreaming, chart.spec)}
      </div>
    </div>
  )
}
