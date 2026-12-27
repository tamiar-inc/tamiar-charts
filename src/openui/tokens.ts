const types = ['text', 'unclear', 'number', 'name', 'sign'] as const

export type Token = {
  type: (typeof types)[number]
  raw: string
  /** How many line breaks are before it; 2 for more. */
  breaks: number
  isIndented: boolean
  /** Nothing is between it and the one before. */
  isGlued: boolean
}

const TOKEN = new RegExp(
  [
    /(?<space>[\s;\u200b-\u200d\u2060]+|(?:\/\/|#)[^\n]*)/,
    /(?<text>"(?:\\[^]|[^"\\])*(?:"|\\?$)|(?<!\w)'(?:\\[^]|[^'\\])*(?:'|\\?$))/,
    // Numbers with - or / between them and no space: a date, a range, or a computation.
    /(?<unclear>\.?\d[\w.]*(?:(?<=\d[eE])[+-]\d+)?(?:(?:(?<!\d[eE])-|\/\/?)(?:\.?\d[\w.]*|[QWH]\d{1,2}(?!\w)))+(?:(?<=T\d\d):[\d:.]+Z?)?)/,
    /(?<number>[$€£]?\.?\d[\w.]*(?:(?<=\d[eE])[+-](?:\d+|$))?(?:%(?=\s*(?:[,\]})\n]|$)))?)/,
    /(?<name>[@$]?[A-Za-z_]\w*)/,
    /(?<sign>[=!<>]=|&&|\|\||[\ud800-\udbff][\udc00-\udfff]|[^])/,
  ]
    .map(({ source }) => source)
    .join('|'),
  'g',
)

export function tokensOf(source: string): Token[] {
  const tokens: Token[] = []
  let gap = '\n'
  for (const { 0: raw, groups } of source.matchAll(TOKEN)) {
    const type = types.find((name) => groups![name] !== undefined)
    if (!type) {
      gap += /^[/#]/.test(raw) ? '' : raw
      continue
    }
    tokens.push({
      type,
      raw: raw === '\u2212' ? '-' : raw,
      breaks: Math.min(2, gap.split('\n').length - 1),
      isIndented: /[ \t]$/.test(gap),
      isGlued: gap === '',
    })
    gap = ''
  }
  return tokens
}

const START = /^\s*\$?[A-Za-z_]\w*\s*=(?!=)/

type Block = { text: string; isInBlock: boolean; isOver: boolean }

/** The code blocks with statements in them, or all of the text when there are none. */
export function blocksOf(source: string): Block[] {
  const outside: string[] = []
  const inside: { lines: string[]; isOver: boolean }[] = []
  let block: (typeof inside)[number] | null = null
  let isInText = false
  for (const line of source.split('\n')) {
    const fence = isInText ? null : /^[ \t]*```[ \t]*([\w.+-]*)[ \t]*(.*)$/.exec(line)
    if (!fence) {
      const lines = block?.lines ?? outside
      lines.push(line)
      const quotes = line.replace(/\\./g, '').split('"').length - 1
      if (isInText || block || START.test(line)) isInText = isInText !== (quotes % 2 === 1)
    } else if (block) {
      block.isOver = true
      block = null
    } else if (!fence[2]!.includes('```')) {
      const code = fence[2]!.startsWith('=') ? fence[1]! + fence[2] : fence[2]!
      block = { lines: START.test(code) ? [code] : [], isOver: false }
      if (fence[1] !== 'openui-js') inside.push(block)
    }
  }
  const programs = inside.filter(({ lines }) => lines.some((line) => START.test(line)))
  if (programs.length === 0) return [{ text: outside.join('\n'), isInBlock: false, isOver: false }]
  return programs.map(({ lines, isOver }) => ({ text: lines.join('\n'), isInBlock: true, isOver }))
}
