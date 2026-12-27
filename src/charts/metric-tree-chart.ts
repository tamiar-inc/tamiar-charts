import { readMetricTree } from '../core/read-graph.ts'
import type { ChartText } from '../core/text.ts'
import type { MetricTreeSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { drawMetricCards } from '../view/metric-cards.ts'
import { arrangeMetricTree, metricTreeHeight } from './arrange-metric-tree.ts'
import { type GraphSelection, NODES } from './graph.ts'
import { type MetricKind, metricKind, type MetricModel } from './metric-kind.ts'
import { plotted, type SelectExtras } from './plotted-chart.ts'

export type MetricTreeChartProps = Omit<MetricTreeSpec, 'type'> & SelectExtras<GraphSelection>

function createKind(): MetricKind {
  const kind = metricKind({
    type: 'metric-tree',
    drawCards: drawMetricCards,
    readProps: readMetricTree,
    isFromRoot: true,
    heightOf: metricTreeHeight,
    arrange: arrangeMetricTree,
  })
  return {
    ...kind,
    read(spec, context) {
      const { model, issues } = kind.read(spec, context)
      return { model: withSublabels(model, context.text), issues }
    },
  }
}

export const metricTreeKind = /* @__PURE__ */ createKind()

function withSublabels(model: MetricModel, text: ChartText): MetricModel {
  const sublabels = model.options.nodes.map(({ sublabel }) => sublabel)
  if (!sublabels.some(Boolean)) return model
  return {
    ...model,
    table() {
      const { columns, rows } = model.table()
      return {
        columns: columns.toSpliced(1, 0, text.sublabel),
        rows: rows.map((row, index) => row.toSpliced(1, 0, sublabels[index] ?? '–')),
      }
    },
    describe(active) {
      const content = model.describe(active)
      const note = active.series === NODES && sublabels[active.index]
      return content && note ? { ...content, note } : content
    },
  }
}

export const MetricTreeChart: ChartComponent<MetricTreeChartProps> =
  /* @__PURE__ */ plotted(metricTreeKind)
