/** A node as text, without the order of its attributes and the ways to write a style. */
export function markup(node: Node, depth = 0): string {
  const indent = '\n'.padEnd(depth + 1)
  if (!(node instanceof Element)) return `${indent}${node.nodeValue}`
  const attributes = [...node.attributes].flatMap(({ name, value }) => {
    if (name !== 'style') return `${name}=${value}`
    const rules = value.split(';').map((rule) => rule.replace(/:\s*/, ':').trim())
    return rules.some(Boolean) ? `style=${rules.filter(Boolean).toSorted().join(';')}` : []
  })
  const tag = [node.nodeName.toLowerCase(), ...attributes.toSorted()].join(' ')
  return indent + tag + [...node.childNodes].map((child) => markup(child, depth + 1)).join('')
}
