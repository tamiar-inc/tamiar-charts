/** What the built-in functions of OpenUI take; they are called with an @. */
export const functions: Record<string, string> = {
  Count: 'array',
  First: 'array',
  Last: 'array',
  Sum: 'numbers',
  Avg: 'numbers',
  Min: 'numbers',
  Max: 'numbers',
  Sort: 'array, field?, direction?',
  Filter: 'array, field, operator, value',
  Round: 'number, decimals?',
  Abs: 'number',
  Floor: 'number',
  Ceil: 'number',
  Each: 'array, varName, template',
  Run: 'ref',
  ToAssistant: 'message, context?',
  OpenUrl: 'url',
  Set: 'variable, value',
  Reset: '...variables',
}

/** These have no @. A Query or Mutation is a statement of its own. */
export const calls: Record<string, string> = {
  Action: 'steps',
  Query: 'tool, arguments?, defaults?, refreshInterval?',
  Mutation: 'tool, arguments?',
}

/** How many arguments fit, from a signature. */
export function rangeOf(signature: string): [least: number, most: number] {
  if (signature.startsWith('...')) return [1, Infinity]
  const names = signature.split(', ')
  return [names.filter((name) => !name.endsWith('?')).length, names.length]
}
