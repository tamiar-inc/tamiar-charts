import {
  type Library,
  type OpenUIError,
  parseMessage,
  Renderer,
  type RendererProps,
} from '@openuidev/react-lang'
import {
  createContext,
  memo,
  type ReactElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import { specOf } from '../core/host-props.ts'
import type { Issue } from '../core/issue.ts'
import { Chart, type ChartProps } from '../react/index.ts'
import { useUnchanged } from '../react/use-unchanged.ts'
import { validate } from '../schema/validate.ts'
import type { ChartCall, ProgramChart as ReadChart } from './chart-reader.ts'
import { readProgram } from './program.ts'

type CheckedChart = ReadChart & { issues: Issue[] }

/** By their keys; null inside of a plain Renderer. */
const Charts = createContext<ReadonlyMap<string, CheckedChart> | null>(null)

/** The components that are charts; a host can have others with the same names. */
export const chartCalls = new WeakMap<object, ChartCall>()

/**
 * The Renderer of OpenUI Lang for programs with charts, with the same props. Charts draw what
 * `readProgram` reads for them; everything else is up to OpenUI. `onError` also gets what is wrong
 * with charts.
 */
export function ChartRenderer<L extends Library>(props: RendererProps<L>): ReactElement {
  const { response, library, isStreaming = false, onError } = props
  const program = useMemo(() => {
    // Without the marker lines of a message that was stored.
    const { content } = parseMessage(response ?? '', { streaming: isStreaming })
    const { text, charts } = readProgram(content, isStreaming, (name) =>
      chartCalls.get(library.components[name]?.component ?? {}),
    )
    return { text, charts: new Map([...charts].map(([key, chart]) => [key, check(chart)])) }
  }, [response, isStreaming, library])

  // As in OpenUI, nothing is reported before the whole text is there.
  const errors = useMemo(
    () => (isStreaming ? [] : [...program.charts.values()].flatMap(errorsOf)),
    [program, isStreaming],
  )
  const others = useRef<OpenUIError[]>([])
  const given = useRef('[]')
  const report = useCallback(() => {
    const all = [...others.current, ...errors]
    const key = JSON.stringify(all)
    if (key === given.current) return
    given.current = key
    onError?.(all)
  }, [errors, onError])
  useEffect(report, [report])

  return (
    <Charts.Provider value={program.charts}>
      <Renderer
        {...(props as RendererProps<L>)}
        response={response === null ? null : program.text}
        {...(onError && {
          onError: (all) => {
            others.current = all
            report()
          },
        })}
      />
    </Charts.Provider>
  )
}

/** What has not ended says nothing about what is missing. */
function check(chart: ReadChart): CheckedChart {
  const { call, spec, isComplete, problem } = chart
  if (problem) return { ...chart, issues: [problem] }
  if (!isComplete) {
    const known = Object.entries(spec).filter(([, value]) => value != null)
    return { ...chart, spec: Object.fromEntries(known), issues: [] }
  }
  const result = validate(spec)
  if (result.ok) return { ...chart, spec: result.spec, issues: [] }
  const isArgument = (path: string) => call.props.includes(path.split(/[.[]/)[0]!)
  const issues = result.errors.map((issue) =>
    isArgument(issue.path) ? issue : { ...issue, path: `options.${issue.path}` },
  )
  return { ...chart, issues }
}

const errorsOf = ({ call, statement, issues }: CheckedChart): OpenUIError[] =>
  issues.map(({ path, message, fix }) => ({
    source: 'runtime',
    code: 'runtime-error',
    component: call.name,
    statementId: statement,
    ...(path && { path }),
    message,
    hint: `${fix} Signature: ${call.signature}`,
  }))

const textOf = ({ message, fix }: Issue) => `${message}. ${fix}`

/** A chart of the program; the text for OpenUI has its key in place of the arguments. */
export function ProgramChart({ type, id }: { type: string; id: unknown }): ReactElement {
  const charts = useContext(Charts)
  const chart = charts?.get(String(id))
  const spec = useUnchanged(chart?.spec)
  if (!chart) {
    const problem = charts
      ? 'OpenUI reads this program in another way than its charts. Close all quotes and brackets.'
      : 'Charts need the ChartRenderer of @tamiar/charts/openui in place of the Renderer.'
    return <StillChart {...({ type } as ChartProps)} error={problem} />
  }
  const frame = { type, title: spec?.title } as ChartProps
  if (chart.problem) return <StillChart {...frame} error={textOf(chart.problem)} />
  if (chart.mustWait) return <StillChart {...frame} loading />
  // A program has no say in what only code can give, e.g. the theme.
  return <StillChart {...(specOf(spec ?? {}) as ChartProps)} loading={!chart.isComplete} />
}

/** Not drawn again for every piece of text that another chart gets. */
const StillChart = memo(Chart)
