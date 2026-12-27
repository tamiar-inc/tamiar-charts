import {
  extractToolResult,
  type McpClientLike,
  type OpenUIError,
  type Library,
  parseMessage,
  Renderer,
  type RendererProps,
  ToolNotFoundError,
} from '@openuidev/react-lang'
import {
  createContext,
  type ReactElement,
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { callOf, typeOf } from './arrange.ts'
import { functions } from './functions.ts'
import { type Program, readProgram } from './program.ts'

export type ProgramContext = {
  progressOf: Program['progressOf']
  /** Whether a `$variable` has the value that the program gives it. */
  isSet: (variable: string) => boolean
  /** Whether data came from a tool; until then a Query has its default, or null. */
  isAnswer: (data: unknown) => boolean
  /** Takes what is wrong with a chart; as in OpenUI, not before the whole text is there. */
  report: ((id: string, errors: OpenUIError[]) => void) | undefined
}

/** Null inside of a plain Renderer. */
export const CurrentProgram = createContext<ProgramContext | null>(null)

/**
 * The Renderer of OpenUI Lang for programs with charts, with the same props. It holds back what may
 * be cut off while the text arrives, and also gives what is wrong with charts to `onError`.
 */
export function ChartRenderer<L extends Library>({
  onError,
  ...props
}: RendererProps<L>): ReactElement {
  const { response, library, isStreaming = false } = props
  const program = useMemo(() => {
    // Without the marker lines of a message that was stored.
    const { content } = parseMessage(response ?? '', { streaming: isStreaming })
    return readProgram(content, isStreaming, library)
  }, [response, isStreaming, library])
  const { collect, report } = useErrors(onError)

  useEffect(() => {
    collect('program', [
      ...program.issues.map(({ path, message, fix }) => ({
        ...syntax,
        message,
        hint: fix,
        statementId: path,
      })),
      ...program.unused.map((name) => ({
        ...syntax,
        severity: 'warning' as const,
        message: `Nothing uses ${name}, so it is not shown`,
        hint: `Add ${name} to a component that root uses, or remove it.`,
        statementId: name,
      })),
    ])
  }, [program, collect])

  // The Renderer sets `$variables` in an effect, which runs before this one.
  const [applied, setApplied] = useState<Program['state'] | null>(null)
  const state = JSON.stringify(program.state)
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => setApplied(JSON.parse(state) as Program['state']), [state])

  /** The argument was not read, which is reported already. */
  const isUnread = ({ code, statementId }: OpenUIError) =>
    /^(?:missing|null)-required$/.test(code) &&
    program.issues.some(({ path }) => path === statementId)

  const { toolProvider, isAnswer } = useAnswers(props.toolProvider)
  const context = useMemo(
    () => ({
      isAnswer,
      progressOf: program.progressOf,
      isSet: (name: string) => applied !== null && applied[name] === program.state[name],
      report: isStreaming ? undefined : report,
    }),
    [program, applied, isAnswer, isStreaming, report],
  )
  return (
    <CurrentProgram.Provider value={context}>
      <Renderer
        {...(props as RendererProps<L>)}
        toolProvider={toolProvider}
        response={response === null ? null : program.text}
        {...(onError && {
          onError: (errors) =>
            collect(
              'renderer',
              errors.filter((error) => !isUnread(error)).map((error) => withHint(error, library)),
            ),
        })}
      />
    </CurrentProgram.Provider>
  )
}

/** OpenUI says nothing on how to correct these. */
function withHint(error: OpenUIError, library: Library): OpenUIError {
  const type = typeOf(error.component ?? '')
  if (error.hint) return error
  if (error.code === 'no-root') {
    const root = error.component || 'the root component'
    return { ...error, hint: `Start with a statement root = …, which calls ${root}.` }
  }
  if (error.code === 'unknown-function') {
    const known = [functions, library.functions, library.actions].flatMap((own) =>
      Object.keys(own ?? {}),
    )
    return { ...error, hint: `Use one of these: ${known.map((name) => `@${name}`).join(', ')}.` }
  }
  if (error.code !== 'excess-args') return error
  const hint = type
    ? `Put all options in one object at the end. Signature: ${callOf(type)}`
    : `Give ${error.component} only the arguments of its signature.`
  return { ...error, hint }
}

type ToolProvider = RendererProps['toolProvider']

const isClient = (tools: NonNullable<ToolProvider>): tools is McpClientLike =>
  typeof tools.callTool === 'function'

/** Remembers what the tools of the host have answered. */
function useAnswers(given: ToolProvider) {
  const latest = useRef(given)
  // The Renderer calls tools in its own effects, which run after these.
  useInsertionEffect(() => {
    latest.current = given
  })
  const [tools] = useState(() => {
    const objects = new WeakSet<object>()
    const values = new Set<unknown>()
    const callTool: McpClientLike['callTool'] = async ({ name, arguments: args }) => {
      const tools = latest.current ?? {}
      let data: unknown
      if (isClient(tools)) data = extractToolResult(await tools.callTool({ name, arguments: args }))
      else if (tools[name]) data = await tools[name](args ?? {})
      else throw new ToolNotFoundError(name, Object.keys(tools))
      if (typeof data === 'object' && data !== null) objects.add(data)
      else values.add(data ?? null)
      return { content: [], structuredContent: data }
    }
    const isAnswer = (data: unknown) => values.has(data) || objects.has(data as object)
    return { toolProvider: { callTool }, isAnswer }
  })
  return given ? tools : { ...tools, toolProvider: given }
}

const syntax = { source: 'parser', code: 'parse-failed' } as const

/** Gives the errors of all parts together, once per change. */
function useErrors(onError: ((errors: OpenUIError[]) => void) | undefined) {
  const latest = useRef(onError)
  useEffect(() => {
    latest.current = onError
    // Charts take their errors back when they leave, which says nothing about the program.
    return () => {
      latest.current = undefined
    }
  })
  const parts = useRef(new Map<string, OpenUIError[]>())
  const given = useRef('[]')
  const isPlanned = useRef(false)
  const collect = useCallback((part: string, errors: OpenUIError[]) => {
    parts.current.set(part, errors)
    if (isPlanned.current) return
    isPlanned.current = true
    queueMicrotask(() => {
      isPlanned.current = false
      const all = [...parts.current.values()].flat()
      const key = JSON.stringify(all)
      if (key === given.current) return
      given.current = key
      latest.current?.(all)
    })
  }, [])
  const report = useCallback(
    (id: string, errors: OpenUIError[]) => collect(`chart ${id}`, errors),
    [collect],
  )
  return { collect, report }
}
