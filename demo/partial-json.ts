/** Reads the start of a JSON text the way a streaming parser does: open parts are closed. */
export function parsePartialJson(text: string): unknown {
  const closers: string[] = []
  let quoted = false
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if (quoted) {
      if (char === '\\') at++
      else if (char === '"') quoted = false
    } else if (char === '"') quoted = true
    else if (char === '{') closers.push('}')
    else if (char === '[') closers.push(']')
    else if (char === '}' || char === ']') closers.pop()
  }
  const end = closers.toReversed().join('')
  let open = quoted ? `${text}"` : text
  while (open) {
    try {
      return JSON.parse(open + end)
    } catch {
      // Drop what is not a value yet: a comma, a key, half of null.
      open = open.replace(/(,|:|"(?:[^"\\]|\\.)*"|[^\s,:{}[\]"]+|\s)$/, '')
      if (/[{[]$/.test(open)) {
        try {
          return JSON.parse(open + end)
        } catch {
          return undefined
        }
      }
    }
  }
  return undefined
}
