import type { ChartSpec } from '@tamiar/charts/schema'
import { Children, type ReactNode } from 'react'
import { LiveChart } from '@/components/live-chart'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs'
import { chooseCode, type CodeLabel, codeLabels, useCodeChoice } from '@/lib/code-choice'

/** A chart and its code, made from a `json chart` code block by lib/remark/remark-charts.ts. */
export function Example({ spec, children }: { spec: string; children: ReactNode }) {
  const chosen = useCodeChoice()
  return (
    <div data-slot="example" className="my-6">
      <div className="not-prose bg-card rounded-xl border p-4">
        <LiveChart spec={JSON.parse(spec) as ChartSpec} />
      </div>
      <Tabs
        value={chosen}
        onValueChange={(label) => chooseCode(label as CodeLabel)}
        className="mt-3 gap-0 [&_pre]:max-h-96"
      >
        <TabsList size="sm" className="max-[360px]:w-full">
          {codeLabels.map((label) => (
            <TabsTab key={label} value={label} className="max-[360px]:px-1">
              {label}
            </TabsTab>
          ))}
        </TabsList>
        {Children.toArray(children).map((code, index) => (
          <TabsPanel key={codeLabels[index]} value={codeLabels[index]} className="[&>div]:my-3">
            {code}
          </TabsPanel>
        ))}
      </Tabs>
    </div>
  )
}
