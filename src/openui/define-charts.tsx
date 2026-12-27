import {
  type ComponentGroup,
  type ComponentRenderProps,
  defineComponent,
  type DefinedComponent,
  type OpenUIError,
  useDataSources,
  useIsQueryLoading,
  useIsStreaming,
  useRendererQuery,
} from '@openuidev/react-lang'
import { memo, type ReactElement, useContext, useEffect, useId, useMemo } from 'react'
import * as z from 'zod'
import { Chart, type ChartProps } from '../chart.tsx'
import type { Issue } from '../core/issue.ts'
import { show } from '../core/read.ts'
import { growing } from '../core/trim-partial-spec.ts'
import { type ChartType, specSchemas } from '../schema/specs.ts'
import { validate } from '../schema/validate.ts'
import { arrangeTypes, callOf, nameOf, positionalProps } from './arrange.ts'
import { CurrentProgram, type ProgramContext } from './chart-renderer.tsx'
import { notesFor } from './notes.ts'
import { CUT } from './statement.ts'

export type ChartComponents = {
  components: DefinedComponent[]
  /** Explains them in the prompt. */
  componentGroup: ComponentGroup
}

const allTypes = Object.keys(specSchemas) as ChartType[]

/** Charts as components of an OpenUI library; the fewer types, the shorter the prompt. */
export function defineCharts(types: readonly ChartType[] = allTypes): ChartComponents {
  const shapes = arrangeTypes(types)
  const components = types.map((type) =>
    defineComponent({
      name: nameOf(type),
      description: specSchemas[type].description ?? '',
      props: z.object(shapes[type]!),
      component: ({ props, statementId, bindSource }: ComponentRenderProps) => (
        <ProgramChart
          type={type}
          given={props}
          source={statementId ?? bindSource?.()['data-openui-source']}
        />
      ),
    }),
  )
  return {
    components,
    componentGroup: {
      name: 'Charts',
      components: types.map(nameOf),
      notes: notesFor(types),
    },
  }
}

function ProgramChart({
  type,
  given,
  source,
}: {
  type: ChartType
  given: Record<string, unknown>
  /** The statement it is in, e.g. `sales`, or `root.2` when it is written inside of another. */
  source: string | undefined
}): ReactElement {
  const program = useContext(CurrentProgram)
  const isStreaming = useIsStreaming()
  const isQuerying = useIsQueryLoading()
  if (!program) {
    // Nobody knows what is cut off, or which of the charts use a Query.
    const isArriving = isStreaming || isQuerying
    return <CheckedChart {...{ type, given, source, isArriving }} mustWait={isStreaming} />
  }
  const { isComplete, mustWait, variables, unset, queries, issue } = program.progressOf(source)
  const hasOldState = !variables.every(program.isSet)
  const chart = {
    type,
    given,
    source,
    isArriving: !isComplete || hasOldState,
    mustWait: mustWait || hasOldState,
    problem: issue && `${issue.message}. ${issue.fix}`,
    report: program.report,
  }
  const isLive = !isStreaming && !issue && queries.length + unset.length > 0
  return isLive ? <LiveChart {...{ chart, queries, unset }} /> : <CheckedChart {...chart} />
}

/** A chart with values that come after the program: from a Query, or a `$variable` of the host. */
function LiveChart({
  chart,
  queries,
  unset,
}: {
  chart: CheckedChartProps
  queries: string[]
  unset: string[]
}): ReactElement {
  const { isAnswer } = useContext(CurrentProgram)!
  const sources = useDataSources()
  const { errors } = useRendererQuery()
  const waiting = queries.filter((name) => !isAnswer(sources?.queries[name]?.data))
  const isWaiting =
    waiting.length > 0 || unset.some((name) => (sources?.state[name] ?? null) === null)
  const isLoading = queries.some((name) => sources?.queries[name]?.loading)
  const failed = errors.find(({ statementId }) => waiting.includes(statementId!))
  return (
    <CheckedChart
      {...chart}
      isArriving={chart.isArriving || isWaiting}
      mustWait={chart.mustWait || isWaiting}
      isRefreshing={isLoading}
      problem={failed && !isLoading ? failed.message : chart.problem}
    />
  )
}

type CheckedChartProps = {
  type: ChartType
  given: Record<string, unknown>
  source: string | undefined
  /** What is missing or wrong can still come. */
  isArriving: boolean
  mustWait: boolean
  /** All is there, and newer data is on its way. */
  isRefreshing?: boolean
  problem?: string | undefined
  report?: ProgramContext['report'] | undefined
}

/** Not drawn again for every piece of text that another chart gets. */
const CheckedChart = memo(function CheckedChart({
  type,
  given,
  source,
  isArriving,
  mustWait,
  isRefreshing = false,
  problem,
  report,
}: CheckedChartProps): ReactElement {
  const id = useId()
  const { spec, issues } = useMemo(
    () => readProps(type, given, isArriving),
    [type, given, isArriving],
  )
  useEffect(() => {
    // What is wrong with the program is reported once, by the renderer.
    report?.(id, problem ? [] : issues.map((issue) => errorOf(type, source, issue)))
    return () => report?.(id, [])
  }, [report, id, problem, issues, type, source])

  const frame = { type, title: spec.title } as ChartProps
  if (problem) return <Chart {...frame} error={problem} />
  // Null is the name of options that are still to come.
  if (mustWait || (isArriving && given.options !== undefined && !isObject(given.options)))
    return <Chart {...frame} loading />
  const [first] = issues
  if (first?.path === 'options')
    return <Chart {...frame} error={`${first.message}. ${first.fix}`} />
  return <Chart {...(spec as ChartProps)} loading={isArriving || isRefreshing} />
})

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function readProps(
  type: ChartType,
  { options, ...props }: Record<string, unknown>,
  isArriving: boolean,
): { spec: Record<string, unknown>; issues: Issue[] } {
  const more = isObject(options) ? options : null
  const spec = { type, ...props, ...more }
  if (isArriving) {
    // Null stands for a name that is not defined yet, not for a missing value.
    const known = Object.entries(spec).filter(([, value]) => value !== null)
    return { spec: withoutCut(Object.fromEntries(known)) as Record<string, unknown>, issues: [] }
  }
  const result = validate(spec)
  if (options != null && !more) {
    const issue: Issue = {
      path: 'options',
      message: `options is ${show(options)}`,
      fix: 'Give one object after the data, or nothing. A comma in a number makes two of it.',
    }
    return { spec, issues: [issue, ...(result.ok ? [] : result.errors)] }
  }
  return result.ok ? { spec: result.spec, issues: [] } : { spec, issues: result.errors }
}

/** Without a text that may be cut off, unless it may be seen growing. */
function withoutCut(value: unknown, key = ''): unknown {
  if (typeof value === 'string' && value.endsWith(CUT)) {
    return growing.has(key) ? value.slice(0, -CUT.length) : undefined
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => withoutCut(item))
    const cut = items.indexOf(undefined)
    return cut < 0 ? items : items.slice(0, cut)
  }
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, item]) => {
      const kept = withoutCut(item, name)
      return kept === undefined ? [] : [[name, kept]]
    }),
  )
}

function errorOf(
  type: ChartType,
  source: string | undefined,
  { path, message, fix }: Issue,
): OpenUIError {
  const [prop = ''] = path.split(/[.[]/)
  const isOption = prop !== 'options' && !positionalProps(type).includes(prop)
  return {
    source: 'runtime',
    code: 'runtime-error',
    component: nameOf(type),
    path: isOption ? `options.${path}` : path,
    message,
    hint: `${fix} Signature: ${callOf(type)}`,
    ...(source !== undefined && { statementId: source }),
  }
}
