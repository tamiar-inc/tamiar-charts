/** The names in what frameworks take as a `class`: a text, a list, or an object of what is on. */
export function classNameOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(classNameOf).filter(Boolean).join(' ')
  if (typeof value !== 'object' || value === null) return ''
  return Object.entries(value)
    .flatMap(([name, isOn]) => (isOn ? name : []))
    .join(' ')
}
