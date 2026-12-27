/** Texts that may be shown while they grow. */
export const growing: ReadonlySet<string> = new Set([
  'title',
  'description',
  'footnote',
  'name',
  'label',
  'sublabel',
  'xLabel',
  'yLabel',
  'sizeLabel',
  'compareLabel',
])

/** What is certain of a value that may be cut off; undefined when nothing is. */
function certain(value: unknown, key: string): unknown {
  if (value === null || typeof value === 'boolean') return value
  if (typeof value === 'string') return growing.has(key) ? value : undefined
  if (Array.isArray(value)) {
    const end = certain(value.at(-1), '')
    return end === undefined ? value.slice(0, -1) : [...value.slice(0, -1), end]
  }
  // The keys of colors are names of series, which say nothing about what arrives last.
  if (typeof value !== 'object' || key === 'colors') return undefined
  const entries = Object.entries(value).filter(([, item]) => item !== undefined)
  const last = entries.pop()
  if (!last) return value
  const end = certain(last[1], last[0])
  return Object.fromEntries(end === undefined ? entries : [...entries, [last[0], end]])
}

/**
 * A spec that a parser made from the start of its JSON, without the end that may be cut off,
 * e.g. 12 of 1200. Texts may still grow. Give it the spec alone: props of the host are complete.
 */
export const trimPartialSpec = <Spec>(partial: Spec): Spec => certain(partial, '') as Spec
