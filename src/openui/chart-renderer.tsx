import { type OpenUIError, type Library, Renderer, type RendererProps } from '@openuidev/react-lang'
import { createContext, type ReactElement, useCallback, useEffect, useMemo, useRef } from 'react'
import { type Program, readProgram } from './program.ts'

export type ProgramContext = {
  progressOf: Program['progressOf']
  /** Takes what is wrong with a chart; an empty list when nothing is. */
  report: (id: string, errors: OpenUIError[]) => void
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
  const program = useMemo(() => readProgram(response ?? '', isStreaming), [response, isStreaming])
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

  const context = useMemo(() => ({ progressOf: program.progressOf, report }), [program, report])
  return (
    <CurrentProgram.Provider value={context}>
      <Renderer
        {...(props as RendererProps<L>)}
        response={response === null ? null : program.text}
        {...(onError && { onError: (errors) => collect('renderer', errors) })}
      />
    </CurrentProgram.Provider>
  )
}

const syntax = { source: 'parser', code: 'parse-failed' } as const

/** Gives the errors of all parts together, once per change. */
function useErrors(onError: ((errors: OpenUIError[]) => void) | undefined) {
  const latest = useRef(onError)
  useEffect(() => {
    latest.current = onError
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
