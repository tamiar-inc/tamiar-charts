/** What an element should be like, as plain data. Attributes have the names of HTML and SVG. */
export type Element = {
  tag: string
  props: Props
  children: (Element | string)[]
}

export type Child = Element | string | number | false | null | undefined | Child[]

export type Style = Record<string, string | number | undefined>

export type Props = {
  /** Tells siblings with the same tag apart. */
  key?: string
  /** Gets the node when it is made or taken over, and null when it goes. */
  ref?: (node: never) => void
  /** Somebody else fills it. */
  foreign?: boolean
  /** Numbers are pixels. */
  style?: Style
  /** `on…` is a listener. */
  [attribute: string]: unknown
}

export function h(tag: string, props?: Props | null, ...children: Child[]): Element {
  const list: Element['children'] = []
  collect(children, list)
  return { tag, props: props ?? {}, children: list }
}

function collect(children: Child[], list: Element['children']): void {
  for (const child of children) {
    if (Array.isArray(child)) collect(child, list)
    else if (child === null || child === undefined || child === false || child === '') continue
    else if (typeof child === 'object') list.push(child)
    // Texts side by side are one node, as in HTML.
    else if (typeof list.at(-1) === 'string') list[list.length - 1] += String(child)
    else list.push(String(child))
  }
}

const notAttributes = new Set(['key', 'ref', 'foreign', 'style'])

/** The value of an attribute, or null without it. */
export function attributeOf(name: string, value: unknown): string | null {
  if (notAttributes.has(name) || typeof value === 'function') return null
  if (value === undefined || value === null) return null
  if (typeof value !== 'boolean' || name.startsWith('aria-')) return String(value)
  return value ? '' : null
}

export const cssOf = (value: string | number): string =>
  typeof value === 'number' ? `${value}px` : value

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escape = (text: string) => text.replaceAll(/[&<>"]/g, (character) => escapes[character]!)

export function toHtml(node: Element | string): string {
  if (typeof node === 'string') return escape(node)
  const { tag, props, children } = node
  const style = Object.entries(props.style ?? {})
    .flatMap(([name, value]) => (value === undefined ? [] : `${name}:${cssOf(value)}`))
    .join(';')
  const attributes = Object.entries(props).flatMap(([name, value]) => {
    const text = name === 'style' ? style || null : attributeOf(name, value)
    return text === null ? [] : ` ${name}="${escape(text)}"`
  })
  return `<${tag}${attributes.join('')}>${children.map(toHtml).join('')}</${tag}>`
}
