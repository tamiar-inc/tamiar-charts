export type Token = {
  raw: string
  start: number
  end: number
  /** How many line breaks are before it. */
  breaks: number
  isIndented: boolean
  /** Nothing is between it and the one before. */
  isGlued: boolean
}

const START = String.raw`\$?[A-Za-z_]\w*\s*=(?!=)`

/** A text; one without its end ends before the next statement. */
const textIn = (quote: string) =>
  String.raw`${quote}(?:\\[^]|[^\\${quote}])*${quote}(?=\s*(?:[,:)\]}]|\n|$))` +
  String.raw`|${quote}(?:\\[^]|(?!\n[ \t]*${START})[^\\${quote}])*(?:${quote}|\\?$)?`

/** Space and comments, texts, signs, and words: all that stands together, e.g. 48k or 4500-30. */
const TOKEN = new RegExp(
  [
    String.raw`(\s+|(?:\/\/|#)[^\n]*)`,
    textIn('"'),
    textIn("'"),
    String.raw`=+|[()[\]{},:]`,
    String.raw`(?:[^\s"'()[\]{},:=#/]|(?<=\w)'|\/(?!\/)|(?<=\d)\/\/(?=\d))+`,
  ].join('|'),
  'g',
)

export function tokensOf(code: string): Token[] {
  const tokens: Token[] = []
  let gap = '\n'
  for (const { 0: raw, 1: space, index: start } of code.matchAll(TOKEN)) {
    if (space) {
      gap += space
      continue
    }
    tokens.push({
      raw,
      start,
      end: start + raw.length,
      breaks: gap.split('\n').length - 1,
      isIndented: /[ \t]$/.test(gap),
      isGlued: gap === '',
    })
    gap = ''
  }
  return tokens
}

/** A text with its end. */
export const CLOSED = /^(["'])(?:\\[^]|(?!\1)[^\\])*\1$/

/** The bracket that closes the one at `from`, of any kind. */
export function closeOf(tokens: Token[], from: number, to: number): number | undefined {
  let depth = 0
  for (let at = from; at < to; at++) {
    const { raw } = tokens[at]!
    if (/^[[({]$/.test(raw)) depth++
    if (/^[\])}]$/.test(raw) && --depth === 0) return at
  }
  return undefined
}

const STARTS = new RegExp(String.raw`^\s*${START}`)
const FENCE = /^[ \t]*```[ \t]*([\w.+-]*)[ \t]*(.*)\r?$/

/** Whether a text in double quotes goes on after a line; those in others and comments do not count. */
const isTextOpen = (line: string, wasOpen: boolean) =>
  `${wasOpen ? '"' : ''}${line}`
    .replace(/"(?:\\.|[^"\\])*"|(?<!\w)'(?:\\.|[^'\\])*'|(?:\/\/|#).*/g, '')
    .includes('"')

/** The program in a message: its code blocks with statements, or else all from the first one on. */
export function codeOf(message: string, isStreaming: boolean): { code: string; isClosed: boolean } {
  const outside: string[] = []
  const blocks: string[][] = []
  let block: string[] | null = null
  let isInText = false
  // The start of a comment or of the end of a code block is nothing yet.
  const given = isStreaming ? message.replace(/(\n)[ \t]*`{1,2}$|(?<!\/)\/+$/, '$1') : message
  for (const line of given.split('\n')) {
    const fence = isInText ? null : FENCE.exec(line)
    if (fence && block) block = null
    else if (fence) {
      const [, tag = '', rest = ''] = fence
      if (rest.includes('```')) continue
      const first = rest.startsWith('=') ? tag + rest : rest
      block = STARTS.test(first) ? [first] : []
      if (tag !== 'openui-js') blocks.push(block)
    } else if (block || outside.length > 0 || STARTS.test(line)) {
      const lines = block ?? outside
      lines.push(line)
      isInText = isTextOpen(line, isInText)
    }
  }
  const programs = blocks.filter((lines) => lines.some((line) => STARTS.test(line)))
  if (programs.length === 0) return { code: outside.join('\n'), isClosed: false }
  return { code: programs.flat().join('\n'), isClosed: block === null }
}
