import type { ChartSpec } from '@tamiar/charts/schema'
import * as themes from '@tamiar/charts/themes'
import { useState } from 'react'
import { LiveChart } from '@/components/live-chart'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'

const { primer, ...others } = themes
/** The default first. */
const presets = { primer, ...others }
type PresetName = keyof typeof presets
const names = Object.keys(presets) as PresetName[]

const quarters = ['Q1', 'Q2', 'Q3', 'Q4']
const sources = [
  { name: 'Search', values: [82, 91, 97, 118] },
  { name: 'Direct', values: [64, 70, 88, 92] },
  { name: 'Social', values: [31, 48, 52, 71] },
  { name: 'Email', values: [22, 26, 35, 38] },
]

const line: ChartSpec = { type: 'line', title: 'Visits', height: 260, x: quarters, series: sources }

const specs: ChartSpec[] = [
  line,
  { type: 'bar', title: 'Visits by source', height: 260, x: quarters, series: sources },
  {
    type: 'pie',
    title: 'Plans',
    height: 260,
    parts: ['Free', 'Starter', 'Team', 'Pro', 'Business', 'Agency', 'School', 'Partner'].map(
      (label, index) => ({ label, value: 40 - index * 4 }),
    ),
  },
  {
    type: 'heatmap',
    title: 'Change to last week',
    height: 260,
    x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    y: ['Morning', 'Noon', 'Evening', 'Night'],
    values: [
      [4, -2, 5, 1, -4],
      [2, 0, 3, -3, 4],
      [-5, 1, -1, 2, 0],
      [3, -4, 2, 5, -1],
    ],
  },
]

const cardClass = 'min-w-0 rounded-xl border p-4'

/** The same charts with any preset. */
export function Presets() {
  const [chosen, choose] = useState<PresetName>('npg')
  return (
    <div data-slot="presets" className="not-prose my-6">
      <SegmentedControl
        role="group"
        aria-label="Preset"
        size="sm"
        className="flex-wrap justify-start"
      >
        {names.map((name) => (
          <SegmentedControlItem
            key={name}
            aria-pressed={name === chosen}
            data-pressed={name === chosen ? '' : undefined}
            onClick={() => choose(name)}
          >
            {name}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {specs.map((spec) => (
          <div key={spec.type} className={`bg-card ${cardClass}`}>
            <LiveChart spec={spec} theme={presets[chosen]} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** A light and a dark chart, whatever the page is like. */
export function Modes() {
  return (
    <div data-slot="modes" className="not-prose my-6 grid gap-4 sm:grid-cols-2">
      <div className={`bg-white text-neutral-800 ${cardClass}`}>
        <LiveChart spec={{ ...line, title: 'Light' }} mode="light" />
      </div>
      <div className={`bg-zinc-950 text-neutral-100 ${cardClass}`}>
        <LiveChart spec={{ ...line, title: 'Dark' }} mode="dark" />
      </div>
    </div>
  )
}
