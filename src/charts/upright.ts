import { gridMarks, referenceMarks } from '../core/axis-marks.ts'
import { type AxesLayout, axesNotes } from '../core/axes.ts'
import type { Mark } from '../core/marks.ts'
import type { Measure } from '../core/measure.ts'
import type { Reference } from '../core/read.ts'
import { layoutReferences, type ReferenceNames, spreadNames } from '../core/references.ts'
import type { ChartText } from '../core/text.ts'
import type { Tick } from '../core/ticks.ts'
import type { Drawing } from './plotted-chart.ts'

/** Draws marks between axes, with values going up. */
export function drawUpright({
  axes,
  marks,
  ticks,
  names,
  placeX,
  measure,
  text,
}: {
  axes: AxesLayout
  marks: Mark[]
  /** Along the plot, from its left. */
  ticks: Tick[]
  names: ReferenceNames
  /** Pixel of the x of a reference. */
  placeX: (x: NonNullable<Reference['x']>) => number | null
  measure: Measure
  text: ChartText
}): Pick<Drawing, 'width' | 'height' | 'marks' | 'axes' | 'references' | 'notes'> {
  const { width, height, plot } = axes
  const xTicks = ticks.map((tick) => ({
    ...tick,
    at: tick.at + plot.x,
    center: tick.center + plot.x,
  }))
  const placed = layoutReferences(names, {
    plot,
    width,
    measure,
    place: ({ x, value }) => (x === undefined ? axes.value(value!) : placeX(x)),
  })
  const { references } = spreadNames(placed, [], plot)
  return {
    width,
    height,
    marks: [...gridMarks({ ...axes, xTicks }), ...marks, ...referenceMarks(references, plot)],
    axes: { ...axes, xTicks },
    references,
    notes: axesNotes(axes, references, text),
  }
}
