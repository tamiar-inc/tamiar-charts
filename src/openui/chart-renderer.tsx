import {
  type OpenUIError,
  type Library,
  parseMessage,
  Renderer,
  type RendererProps,
} from '@openuidev/react-lang'
import {
  createContext,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { callOf, typeOf } from './arrange.ts'
import { type Program, readProgram } from './program.ts'

export type ProgramContext = {
  progressOf: Program['progressOf']
  /** Whether a `$variable` has the value that the program gives it. */
  isSet: (variable: string) => boolean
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
  const { response, isStreaming = false } = props
  const program = useMemo(() => {
    // Without the marker lines of a message that was stored.
    const { content } = parseMessage(response ?? '', { streaming: isStreaming })
    return readProgram(content, isStreaming)
  }, [response, isStreaming])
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

  const context = useMemo(
    () => ({
      progressOf: program.progressOf,
      isSet: (name: string) => applied !== null && applied[name] === program.state[name],
      report: isStreaming ? undefined : report,
    }),
    [program, applied, isStreaming, report],
  )
  return (
    <CurrentProgram.Provider value={context}>
      <Renderer
        {...(props as RendererProps<L>)}
        response={response === null ? null : program.text}
        {...(onError && { onError: (errors) => collect('renderer', errors.map(withHint)) })}
      />
    </CurrentProgram.Provider>
  )
}

/** OpenUI says nothing on how to correct these. */
function withHint(error: OpenUIError): OpenUIError {
  const type = typeOf(error.component ?? '')
  if (error.hint) return error
  if (error.code === 'no-root') {
    const root = error.component || 'the root component'
    return { ...error, hint: `Start with a statement root = …, which calls ${root}.` }
  }
  if (error.code !== 'excess-args') return error
  const hint = type
    ? `Put all options in one object at the end. Signature: ${callOf(type)}`
    : `Give ${error.component} only the arguments of its signature.`
  return { ...error, hint }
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
