import { Component, type ReactElement, type ReactNode } from 'react'
import { type Props, readFrame } from '../core/read.ts'
import type { ChartText } from '../core/text.ts'
import { type ChartExtras, Frame } from './frame.tsx'

export const errorMessage = (error: string | Error, text: ChartText): string =>
  (typeof error === 'string' ? error : error.message) || text.error

type GuardProps = {
  type: keyof ChartText['types']
  props: ChartExtras
  text: ChartText
  defaultHeight?: number
  children: ReactElement
}
type State = { error: Error | null; tried: ReactElement | null }

/** Shows the host's error, or one thrown while drawing, without taking the page down. */
export class Guard extends Component<GuardProps, State> {
  override state: State = { error: null, tried: null }

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  /** New props get another try. */
  static getDerivedStateFromProps(
    { children }: GuardProps,
    { tried }: State,
  ): Partial<State> | null {
    return children === tried ? null : { error: null, tried: children }
  }

  override render(): ReactNode {
    const { type, props, text, defaultHeight, children } = this.props
    const error = props.error || this.state.error
    if (!error) return children
    return (
      <Frame
        options={readFrame(props as Props)}
        type={text.types[type]}
        text={text}
        loading={false}
        problem={{ message: errorMessage(error, text) }}
        empty={false}
        defaultHeight={defaultHeight}
        table={null}
        actions={props.actions}
        className={props.className}
      >
        {null}
      </Frame>
    )
  }
}
