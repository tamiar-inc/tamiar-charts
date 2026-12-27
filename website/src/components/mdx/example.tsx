import type { ChartSpec } from '@tamiar/charts/schema'
import { Children, type ReactNode } from 'react'
import { LiveChart } from '@/components/live-chart'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs'

const labels = ['React', 'JSON']

/** A chart and its code, made from a `json chart` code block by lib/remark/remark-charts.ts. */
export function Example({ spec, children }: { spec: string; children: ReactNode }) {
  return (
    <div data-slot="example" className="my-6">
      <div className="not-prose bg-card rounded-xl border p-4">
        <LiveChart spec={JSON.parse(spec) as ChartSpec} />
      </div>
      <Tabs defaultValue={labels[0]} className="mt-3 gap-0 [&_pre]:max-h-96">
        <TabsList size="sm">
          {labels.map((label) => (
            <TabsTab key={label} value={label}>
              {label}
            </TabsTab>
          ))}
        </TabsList>
        {Children.toArray(children).map((code, index) => (
          <TabsPanel key={labels[index]} value={labels[index]} className="[&>div]:my-3">
            {code}
          </TabsPanel>
        ))}
      </Tabs>
    </div>
  )
}
