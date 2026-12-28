import * as z from 'zod'
import { colorPattern } from '../core/color.ts'
import { linkKinds, statuses } from '../core/read-graph.ts'
import { MAX_HEIGHT, MIN_HEIGHT } from '../core/read.ts'
import { intervals, lifecycleStages } from '../core/read-presets.ts'
import { directions } from '../core/direction.ts'

const valueFormat = z
  .union([
    z.enum(['number', 'compact', 'percent', 'duration']),
    z.templateLiteral(['currency:', z.string().regex(/^[A-Z]{3}$/)]),
  ])
  .describe(
    'currency:USD for money, with any ISO 4217 code. percent: 0.25 is 25%. duration: seconds. compact: 1.2M',
  )

const xFormat = z
  .union([z.enum(['year', 'date']), valueFormat])
  .describe(
    'For x that are numbers; ISO dates need none. year: 1998 instead of 1,998. date: milliseconds since 1970',
  )

const values = z.array(z.number().nullable())

/** Before the data, so that a streamed chart does not change its look at the end. */
const first = {
  title: z.string().optional(),
  format: valueFormat.optional(),
  height: z.number().min(MIN_HEIGHT).max(MAX_HEIGHT).optional().describe('Total height in pixels'),
}

const texts = {
  description: z.string().optional().describe('One sentence under the title'),
  footnote: z.string().optional().describe('Source or caveat, under the chart'),
}

const stacked = z.boolean().optional().describe('Add the series up to a total; not with previous')

const direction = z.enum(directions).optional()

const x = z
  .array(z.union([z.string(), z.number()]))
  .describe('Categories, numbers or ISO dates (2026-01 or 2026-01-31)')

const compareLabel = z.string().optional().describe('What previous is, e.g. Last month')

const interval = z.enum(intervals).optional().describe('Length of a period; default: day')

const incomplete = z
  .int()
  .min(0)
  .optional()
  .describe('How many periods at the end have not ended yet; drawn dashed')

const legend = z.boolean().optional().describe('Default: shown where the chart needs it')

const colorsByName = z.record(
  z.string(),
  z.union([z.int().min(1).max(8), z.string().regex(colorPattern)]),
)

const colors = colorsByName
  .optional()
  .describe('By name of a series or part: a palette color 1 to 8, or a hex color')

const referenceList = z.array(
  z.strictObject({
    label: z.string(),
    value: z.number().optional().describe('A line at this value, e.g. a goal'),
    x: z.union([z.string(), z.number()]).optional().describe('A line at this x, e.g. a release'),
  }),
)

const references = referenceList.optional().describe('Reference lines, each with either value or x')

const axisLabels = { xLabel: z.string().optional(), yLabel: z.string().optional() }

const seriesItem = {
  name: z.string(),
  values: values.describe('One per x; null where there is no data'),
}

const seriesList = z.array(
  z.strictObject({
    ...seriesItem,
    previous: values.optional().describe('Same length: the values of the period to compare with'),
  }),
)

const series = {
  xFormat: xFormat.optional(),
  incomplete,
  x,
  series: seriesList,
  ...texts,
  ...axisLabels,
  legend,
  colors,
  references,
  compareLabel,
}

const other = z
  .boolean()
  .optional()
  .describe('true if it collects everything not listed on its own; drawn gray')

const parts = {
  total: z
    .number()
    .min(0)
    .optional()
    .describe('The whole, if the parts are not all of it; the difference is shown as not listed'),
  parts: z
    .array(z.strictObject({ label: z.string(), value: z.number().min(0), other }))
    .describe('They do not overlap; use a bar chart if they do'),
  ...texts,
  legend,
  colors,
}

const people = z.array(z.number().min(0).nullable())

const retention = {
  title: first.title,
  height: first.height,
  interval,
  x: z.array(z.int().min(0)).describe('Periods after the start: 0, 1, 2 and so on'),
  series: z
    .array(
      z.strictObject({
        name: z
          .string()
          .describe('ISO date of the period in which these people started, or the name of a group'),
        size: z.number().min(0).describe('How many people started'),
        values: people.describe(
          'How many of them came back, per x; people, not shares. Leave out periods that have not begun',
        ),
        incomplete: z
          .int()
          .min(0)
          .optional()
          .describe('How many periods at the end of values have not ended yet'),
      }),
    )
    .describe('One per cohort'),
  ...texts,
  ...axisLabels,
  legend,
}

const id = z.string().describe('Unique; the links name it')

const label = z.string().optional().describe('Default: the id')

const flowNode = {
  id,
  label,
  value: z
    .number()
    .min(0)
    .optional()
    .describe('Default: what comes in, or what goes on and stops, whichever is more'),
  stopped: z
    .number()
    .min(0)
    .optional()
    .describe('How much of the value ends here, e.g. people who left'),
  other,
}

const flowNodesNote =
  'Links do not go in a circle: a page that comes again is another node, e.g. ids 1:/pricing and 3:/pricing'

const flowLinks = z
  .array(z.strictObject({ source: z.string(), target: z.string(), value: z.number().min(0) }))
  .describe('value: how much goes from the node source to the node target')

const treeDirection = direction.describe('Default: down; right for many children or little width')

const previous = z
  .number()
  .nullable()
  .optional()
  .describe('Value to compare with; shows the change')

const metric = {
  value: z
    .number()
    .nullable()
    .optional()
    .describe('null shows No data; leave it out to show only the name'),
  previous,
  format: valueFormat.optional().describe('Default: format of the chart'),
}

const nodeText = z.string().optional()

const metrics = {
  links: z
    .array(
      z.strictObject({
        source: z.string(),
        target: z.string(),
        kind: z
          .enum(linkKinds)
          .describe(
            'component: source is a part of target. driver: source has an effect on target',
          ),
        label: z.string().optional().describe('Short, e.g. × or +0.4'),
      }),
    )
    .describe('From the part, child or cause (source) to the whole, parent or effect (target)'),
  ...texts,
  legend,
  compareLabel,
}

const relations = {
  nodes: z.array(
    z.strictObject({
      id,
      label,
      ...metric,
      status: z
        .enum(statuses)
        .optional()
        .describe('good: on track. warning: at risk. bad: off track'),
      description: nodeText,
    }),
  ),
  ...metrics,
}

/** Schemas that several types use, by the names they have in a prompt. */
export const namedSchemas = {
  Format: valueFormat,
  XFormat: xFormat,
  Values: values,
  Colors: colorsByName,
  References: referenceList,
  Periods: retention.x,
  Cohorts: retention.series,
  MetricNodes: relations.nodes,
  MetricLinks: metrics.links,
}

export const specSchemas = {
  line: z
    .strictObject({
      type: z.literal('line'),
      ...first,
      cumulative: z.boolean().optional().describe('Draw the running total of values'),
      ...series,
    })
    .describe('Change over an ordered x'),
  area: z
    .strictObject({ type: z.literal('area'), ...first, stacked, ...series })
    .describe('Volume over an ordered x; stacked: parts of a total over time'),
  bar: z
    .strictObject({
      type: z.literal('bar'),
      ...first,
      stacked,
      horizontal: z.boolean().optional().describe('For long category names or rankings'),
      ...series,
    })
    .describe('Compare categories, periods or parts that overlap'),
  slope: z
    .strictObject({ type: z.literal('slope'), ...first, ...series })
    .describe('Change of several series between exactly two x'),
  kpi: z
    .strictObject({
      type: z.literal('kpi'),
      ...first,
      value: z.number().nullable(),
      ...texts,
      previous,
      compareLabel,
      trend: values.optional().describe('Values over time for a small line'),
      x: x.optional().describe('The x of each value in trend'),
      xFormat: xFormat.optional(),
    })
    .describe('One key figure, with its change and a small trend line'),
  'lifecycle-bar': z
    .strictObject({
      type: z.literal('lifecycle-bar'),
      ...first,
      incomplete,
      x: x.describe('ISO dates of the periods'),
      series: z.array(
        z.strictObject({
          name: z
            .enum(lifecycleStages)
            .describe(
              'new: active for the first time. returning: also active in the period before. resurrecting: back after a break. dormant: active in the period before, but not in this one',
            ),
          values: people.describe('People per x; dormant is a positive number too, drawn below 0'),
        }),
      ),
      ...texts,
      ...axisLabels,
      legend,
      references,
    })
    .describe(
      'Active people per period as new, returning or resurrecting, and those who went dormant',
    ),
  pie: z
    .strictObject({ type: z.literal('pie'), ...first, ...parts })
    .describe('Up to about 6 parts of a whole'),
  donut: z
    .strictObject({ type: z.literal('donut'), ...first, ...parts })
    .describe('A pie with the total in the middle'),
  'proportion-bar': z
    .strictObject({ type: z.literal('proportion-bar'), ...first, ...parts })
    .describe('Parts of a whole as one flat bar, where there is little height'),
  map: z
    .strictObject({
      type: z.literal('map'),
      ...first,
      parts: z.array(
        z.strictObject({
          label: z.string().describe('ISO 3166-1 alpha-2 code of a country, e.g. TW'),
          value: z.number(),
          other: other.describe(
            'Whether it is not one country, e.g. Unknown; listed below the map',
          ),
        }),
      ),
      ...texts,
      legend,
    })
    .describe('A value per country, as shades on a world map'),
  funnel: z
    .strictObject({
      type: z.literal('funnel'),
      ...first,
      direction: direction.describe('Default: right; down for long labels or little width'),
      steps: z
        .array(z.strictObject({ label: z.string(), value: z.number().min(0) }))
        .describe(
          'In order. value: how many did this step and all before; the conversion is computed',
        ),
      ...texts,
    })
    .describe('How many people get through the steps of a process'),
  scatter: z
    .strictObject({
      type: z.literal('scatter'),
      ...first,
      xFormat: xFormat.optional(),
      sizeFormat: valueFormat.optional(),
      series: z.array(
        z.strictObject({
          name: z.string(),
          points: z.array(
            z.strictObject({
              x: z.number(),
              y: z.number(),
              size: z.number().min(0).optional().describe('A third number, shown as area'),
              label: z.string().optional(),
            }),
          ),
        }),
      ),
      ...texts,
      ...axisLabels,
      sizeLabel: z.string().optional(),
      legend,
      colors,
      references,
    })
    .describe('Relation between two numbers, as points'),
  boxplot: z
    .strictObject({
      type: z.literal('boxplot'),
      ...first,
      incomplete,
      boxes: z.array(
        z.strictObject({
          label: z.string().describe('A category or an ISO date'),
          min: z
            .number()
            .describe('End of the lower whisker: the lowest value that is not an outlier'),
          q1: z.number(),
          median: z.number(),
          q3: z.number(),
          max: z
            .number()
            .describe('End of the upper whisker: the highest value that is not an outlier'),
          mean: z.number().optional(),
          count: z.number().min(0).optional().describe('How many values there are'),
          outliers: z.array(z.number()).optional(),
        }),
      ),
      ...texts,
      ...axisLabels,
      references,
    })
    .describe('Distribution of values, compared between groups or periods'),
  histogram: z
    .strictObject({
      type: z.literal('histogram'),
      ...first,
      xFormat: xFormat.optional(),
      bins: z
        .array(z.strictObject({ from: z.number(), to: z.number(), count: z.number().min(0) }))
        .describe(
          'Ranges that do not overlap, each from (included) to (not included). from and to have the xFormat, count has the format',
        ),
      ...texts,
      ...axisLabels,
      references,
    })
    .describe('Distribution of one number, as counts per range'),
  heatmap: z
    .strictObject({
      type: z.literal('heatmap'),
      ...first,
      xFormat: xFormat.optional(),
      x,
      y: x.describe('Like x, for the rows'),
      values: z.array(values).describe('One row per y, each with one value per x'),
      ...texts,
      ...axisLabels,
      legend,
    })
    .describe('A value for every pair of x and y, e.g. weekday and hour'),
  'retention-heatmap': z
    .strictObject({ type: z.literal('retention-heatmap'), ...retention })
    .describe('How many people of each cohort come back, as a table of shades'),
  'retention-curve': z
    .strictObject({ type: z.literal('retention-curve'), ...retention, colors, references })
    .describe('Retention as lines, to compare a few cohorts or groups'),
  sankey: z
    .strictObject({
      type: z.literal('sankey'),
      ...first,
      nodes: z.array(z.strictObject(flowNode)).describe(flowNodesNote),
      links: flowLinks,
      ...texts,
    })
    .describe('How much flows from node to node, e.g. people from page to page'),
  'funnel-flow': z
    .strictObject({
      type: z.literal('funnel-flow'),
      ...first,
      nodes: z
        .array(
          z.strictObject({
            ...flowNode,
            step: z
              .int()
              .min(1)
              .optional()
              .describe(
                'Its number in the funnel: 1, 2, 3 and so on. Its value counts only who did all steps before. Leave out for what people did in between',
              ),
          }),
        )
        .describe(flowNodesNote),
      links: flowLinks,
      ...texts,
    })
    .describe('A funnel with the paths that people take before, between and after its steps'),
  'metric-tree': z
    .strictObject({
      type: z.literal('metric-tree'),
      ...first,
      direction: treeDirection,
      nodes: z
        .array(
          z.strictObject({
            id,
            label,
            sublabel: nodeText.describe(
              'What exactly it counts, right below the label, e.g. Last 30 days',
            ),
            ...metric,
            description: nodeText,
          }),
        )
        .describe('Exactly one, the top metric, has no target. Links do not go in a circle'),
      ...metrics,
    })
    .describe('The components and drivers of one top metric; a metric can have several targets'),
  tree: z
    .strictObject({
      type: z.literal('tree'),
      ...first,
      direction: treeDirection,
      ...relations,
    })
    .describe(
      'A hierarchy with numbers where every node but the root has one parent, e.g. sales by region and city',
    ),
  network: z
    .strictObject({ type: z.literal('network'), ...first, ...relations })
    .describe('Metrics that act on each other, also in a circle or without one on top'),
  table: z
    .strictObject({
      type: z.literal('table'),
      ...first,
      columns: z.array(
        z.strictObject({
          label: z.string(),
          format: xFormat.optional().describe('Default: format of the chart'),
        }),
      ),
      rows: z
        .array(z.array(z.union([z.string(), z.number(), z.null()])))
        .describe('One cell per column; numbers as numbers, dates as ISO dates, null for no data'),
      ...texts,
    })
    .describe('Exact values, or more of them than a chart can show'),
}

export const chartSchema = z.discriminatedUnion('type', [
  specSchemas.line,
  specSchemas.area,
  specSchemas.bar,
  specSchemas.slope,
  specSchemas.kpi,
  specSchemas['lifecycle-bar'],
  specSchemas.pie,
  specSchemas.donut,
  specSchemas['proportion-bar'],
  specSchemas.map,
  specSchemas.funnel,
  specSchemas.scatter,
  specSchemas.boxplot,
  specSchemas.histogram,
  specSchemas.heatmap,
  specSchemas['retention-heatmap'],
  specSchemas['retention-curve'],
  specSchemas.sankey,
  specSchemas['funnel-flow'],
  specSchemas['metric-tree'],
  specSchemas.tree,
  specSchemas.network,
  specSchemas.table,
])

export type LineSpec = z.infer<typeof specSchemas.line>
export type AreaSpec = z.infer<typeof specSchemas.area>
export type BarSpec = z.infer<typeof specSchemas.bar>
export type SlopeSpec = z.infer<typeof specSchemas.slope>
export type KpiSpec = z.infer<typeof specSchemas.kpi>
export type LifecycleBarSpec = z.infer<(typeof specSchemas)['lifecycle-bar']>
export type PieSpec = z.infer<typeof specSchemas.pie>
export type DonutSpec = z.infer<typeof specSchemas.donut>
export type ProportionBarSpec = z.infer<(typeof specSchemas)['proportion-bar']>
export type MapSpec = z.infer<typeof specSchemas.map>
export type FunnelSpec = z.infer<typeof specSchemas.funnel>
export type ScatterSpec = z.infer<typeof specSchemas.scatter>
export type BoxplotSpec = z.infer<typeof specSchemas.boxplot>
export type HistogramSpec = z.infer<typeof specSchemas.histogram>
export type HeatmapSpec = z.infer<typeof specSchemas.heatmap>
export type RetentionHeatmapSpec = z.infer<(typeof specSchemas)['retention-heatmap']>
export type RetentionCurveSpec = z.infer<(typeof specSchemas)['retention-curve']>
export type SankeySpec = z.infer<typeof specSchemas.sankey>
export type FunnelFlowSpec = z.infer<(typeof specSchemas)['funnel-flow']>
export type MetricTreeSpec = z.infer<(typeof specSchemas)['metric-tree']>
export type TreeSpec = z.infer<typeof specSchemas.tree>
export type NetworkSpec = z.infer<typeof specSchemas.network>
export type TableSpec = z.infer<typeof specSchemas.table>
export type ChartSpec = z.infer<typeof chartSchema>
export type ChartType = ChartSpec['type']
