import { attributeOf, cssOf, type Element, type Props } from './element.ts'

const SVG = 'http://www.w3.org/2000/svg'

/** What a node was made from; those of a server do not have it. */
const source = Symbol('source')

type ElementNode = (HTMLElement | SVGElement) & { [source]?: Element }

const sourceOf = (node: EventTarget | null) => (node as ElementNode)[source]

const nothing: Props = {}

/** Makes the children of a node like that, and keeps the nodes that fit, with focus and scrolling. */
export function patchChildren(parent: ParentNode & Node, children: (Element | string)[]): void {
  const old: (ChildNode | null)[] = [...parent.childNodes]
  let start = 0
  const kept = children.map((child) => {
    while (start < old.length && !old[start]) start++
    // Mostly the next one, so a long table takes no longer per row.
    for (let at = start; at < old.length; at++) {
      const node = old[at]
      if (!node || !fits(node, child)) continue
      old[at] = null
      return node
    }
    return null
  })
  // First what goes, so that a ref that moves to a new node hears of that last.
  for (const node of old) {
    if (!node) continue
    release(sourceOf(node))
    node.remove()
  }
  let next = parent.firstChild
  children.forEach((child, index) => {
    const node = kept[index]
    if (!node) return parent.insertBefore(create(child, isSvg(parent)), next)
    if (node === next) next = next.nextSibling
    else parent.insertBefore(node, next)
    if (typeof child !== 'string') patch(node as ElementNode, child)
    else if (node.nodeValue !== child) node.nodeValue = child
  })
}

const isSvg = (node: Node) => (node as globalThis.Element).namespaceURI === SVG

function fits(node: Node, child: Element | string): boolean {
  if (typeof child === 'string') return node.nodeType === Node.TEXT_NODE
  const old = sourceOf(node)
  return node.nodeName.toLowerCase() === child.tag && (!old || old.props.key === child.props.key)
}

function create(child: Element | string, inSvg: boolean): Node {
  if (typeof child === 'string') return document.createTextNode(child)
  const { tag, props, children } = child
  const asSvg = inSvg || tag === 'svg'
  const node: ElementNode = asSvg ? document.createElementNS(SVG, tag) : document.createElement(tag)
  know(node, child, nothing)
  for (const inner of children) node.appendChild(create(inner, asSvg))
  tell(props, node)
  return node
}

function patch(node: ElementNode, element: Element): void {
  const old = node[source]
  if (old === element) return
  if (!old) node.removeAttribute('style')
  know(node, element, old?.props ?? attributesOf(node))
  if (!old) tell(element.props, node)
  if (!element.props.foreign) patchChildren(node, element.children)
}

const attributesOf = (node: globalThis.Element): Props =>
  Object.fromEntries(Array.from(node.attributes, ({ name, value }) => [name, value]))

/** Gives a node the attributes, style and listeners of an element. */
function know(node: ElementNode, element: Element, before: Props): void {
  const { props } = element
  node[source] = element
  for (const name in before) {
    if (!(name in props) && attributeOf(name, before[name]) !== null) node.removeAttribute(name)
  }
  for (const name in props) {
    if (name.startsWith('on') && !before[name]) node.addEventListener(name.slice(2), dispatch)
    const value = attributeOf(name, props[name])
    if (value === attributeOf(name, before[name])) continue
    if (value === null) node.removeAttribute(name)
    else node.setAttribute(name, value)
  }
  // One by one, which a strict content security policy allows, and which keeps what others set.
  const [from = {}, to = {}] = [before.style, props.style]
  for (const name in from) if (to[name] === undefined) node.style.removeProperty(name)
  for (const name in to) {
    const value = to[name]
    if (value !== undefined && value !== from[name]) node.style.setProperty(name, cssOf(value))
  }
}

function dispatch(event: Event): void {
  const listener = sourceOf(event.currentTarget)?.props[`on${event.type}`]
  if (typeof listener === 'function') listener(event)
}

const tell = ({ ref }: Props, node: Node | null) =>
  (ref as ((node: Node | null) => void) | undefined)?.(node)

function release(element: Element | string | undefined): void {
  if (!element || typeof element === 'string') return
  tell(element.props, null)
  element.children.forEach(release)
}
