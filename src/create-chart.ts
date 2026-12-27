import type { ChartConfig } from './core/config.ts'
import type { HostProps } from './core/host-props.ts'
import { type ChartText, defaultText } from './core/text.ts'
import { mergeThemes, type Theme, themeStyle } from './core/theme.ts'
import type { ChartComponent, Config, Host, View } from './view/chart.ts'
import { type Element, h, toHtml } from './view/element.ts'
import { errorFrame } from './view/frame.ts'
import { createEffect, createUnchanged, memo } from './view/memo.ts'
import { patchChildren } from './view/patch.ts'

export type ChartHost = ChartConfig & {
  /** Has to be the same on a server and in the browser. Default: a new one. */
  idPrefix?: string
  /** More attributes of the element of the chart, without those it has itself. */
  attributes?: Record<string, string>
  /** An element at the top right, e.g. a menu. */
  actions?: Node | null
  /** Gets a place at the top right to put something in, and null when it goes. */
  onActionsTarget?: ((target: HTMLElement | null) => void) | null
}

export type ChartController<Props> = {
  /** HTML for a server. */
  prerender: () => string
  /** Shows the chart in an element, and takes over what `prerender` gave for it. */
  mount: (container: HTMLElement) => void
  /** Replaces all props, and the host if there is one. */
  update: (props: Props, host?: ChartHost) => void
  /**
   * Stops listening, and leaves the chart as it is until it is mounted in the same element again.
   * For wrappers of frameworks that do not tell whether they hide a chart or remove it.
   */
  pause: () => void
  /** Empties the element. The chart can be mounted again. */
  destroy: () => void
}

const DEFAULT_LOCALE = 'en-US'

function isLocale(locale: unknown): locale is string {
  try {
    return typeof locale === 'string' && Intl.getCanonicalLocales(locale).length === 1
  } catch {
    return false
  }
}

let charts = 0

/** Shows one chart, for a page without a framework and for the wrappers of all frameworks. */
export function createChart<Props extends object>(
  component: ChartComponent<Props>,
  firstProps: NoInfer<Props>,
  firstHost: ChartHost = {},
): ChartController<Props> {
  const prefix = firstHost.idPrefix ?? `tc-${++charts}`
  let props: Props & HostProps = firstProps
  let host = firstHost
  let container: HTMLElement | null = null
  let isMounted = false
  let shown: ChartComponent<Props> | null = null
  let view: View<Props> | null = null
  let views = 0
  /** Thrown while drawing. New props get another try. */
  let failure: Error | null = null

  let actionsTarget: HTMLElement | null = null
  const placing = createEffect()

  let isDrawing = false
  let isStale = false
  /** What was asked for while drawing. */
  let waiting: (() => void)[] = []

  const inner: Host = {
    refresh: draw,
    id: (part) => `${prefix}-${part}`,
    isLive: () => isMounted,
    actions: () =>
      host.actions || host.onActionsTarget
        ? h('span', {
            key: 'actions',
            class: 'tc-actions',
            foreign: true,
            ref: (node: HTMLElement | null) => (actionsTarget = node),
          })
        : null,
  }

  const unchangedText = createUnchanged<Partial<ChartText> | undefined>()
  const textOf = memo((words?: Partial<ChartText>): ChartText => ({ ...defaultText, ...words }))
  const unchangedTheme = createUnchanged<Theme>()
  const styleOf = memo(themeStyle)

  /** Charts know nothing of the theme, so that another one is only another style. */
  function render(): Element {
    const figure = renderFigure()
    const theme = unchangedTheme(mergeThemes(host.theme, props.theme))
    const style = { ...figure.props.style, ...styleOf(theme, props.mode ?? host.mode) }
    return { ...figure, props: { ...host.attributes, ...figure.props, style } }
  }

  function renderFigure(): Element {
    const wanted = component.resolve?.(props) ?? component
    if (wanted !== shown) {
      drop()
      shown = wanted
    }
    const locale = props.locale ?? host.locale
    const config: Config = {
      locale: isLocale(locale) ? locale : DEFAULT_LOCALE,
      text: textOf(unchangedText(host.text)),
    }
    if (!props.error && !failure) {
      try {
        if (!view) {
          view = wanted.create(inner)
          views++
        }
        const figure = view.render(props, config)
        // Another view gets nodes of its own, as it only knows those it was given.
        return { ...figure, props: { ...figure.props, key: `view ${views}` } }
      } catch (error) {
        fail(error)
      }
    }
    const { type, height } = wanted
    const { text } = config
    return errorFrame(inner, props, props.error || failure!, {
      type: type ? text.types[type] : text.error,
      text,
      height,
    })
  }

  function drop(): void {
    view?.destroy?.()
    view = null
  }

  function fail(error: unknown): void {
    failure = error instanceof Error ? error : new Error(String(error))
    console.error(error)
    drop()
  }

  function show(node: HTMLElement): void {
    try {
      patchChildren(node, [render()])
      // What was just rendered may take space, e.g. a note under the plot. Only once more,
      // because a note can depend on the space.
      if (view?.measure?.()) patchChildren(node, [render()])
      view?.settle?.()
    } catch (error) {
      fail(error)
      patchChildren(node, [render()])
    }
  }

  function draw(): void {
    if (!container || !isMounted) return
    // E.g. an element that goes loses the focus, which is an event.
    if (isDrawing) {
      isStale = true
      return
    }
    isDrawing = true
    isStale = false
    try {
      show(container)
      placeActions()
    } finally {
      isDrawing = false
      const acts = waiting
      waiting = []
      for (const act of acts) act()
    }
    if (isStale) draw()
  }

  /** The elements cannot go while they are being changed. */
  function whenDrawn(act: () => void): void {
    if (isDrawing) waiting.push(act)
    else act()
  }

  function placeActions(): void {
    const target = actionsTarget
    const { actions, onActionsTarget } = host
    placing.run([target, actions, onActionsTarget], () => {
      if (!target) return
      if (actions) target.replaceChildren(actions)
      onActionsTarget?.(target)
      return () => onActionsTarget?.(null)
    })
  }

  return {
    prerender: () => toHtml(render()),
    mount: (node) =>
      whenDrawn(() => {
        if (isMounted) throw new Error('This chart is already mounted.')
        container = node
        isMounted = true
        draw()
      }),
    update(nextProps, nextHost = host) {
      props = nextProps
      host = nextHost
      failure = null
      draw()
    },
    pause: () =>
      whenDrawn(() => {
        isMounted = false
        view?.destroy?.()
      }),
    destroy: () =>
      whenDrawn(() => {
        const node = container
        container = null
        isMounted = false
        drop()
        if (node) patchChildren(node, [])
        placing.stop()
      }),
  }
}
