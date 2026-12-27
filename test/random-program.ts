import { bell, random } from '../demo/story.ts'

/** A value as it is written, and what it says. */
type Written = { text: string; value: unknown }

export type RandomProgram = {
  source: string
  /** Of each chart, by the first letter of its title. */
  specs: Record<string, Record<string, unknown>>
  /** Whether something is written in a way that is known to be wrong. */
  isWrong: boolean
}

const wrongNumbers = [
  { value: 1200, text: '1,200' },
  { value: 1200, text: '1 200' },
  { value: 48_000, text: '48k' },
  { value: 0.12, text: '12%' },
  { value: 5, text: '$5' },
  { value: -5, text: '–5' },
  { value: 500, text: '~500' },
  { value: 1.5, text: '1,5' },
  { value: 7, text: '7 of 9' },
  { value: 1_048_200.5, text: '1,048,200.50' },
  { value: 12, text: '12 +' },
  { value: 1200, text: "1'200" },
  { value: 3, text: '3)' },
]

/**
 * Programs with charts, nested, in any order. They are right, and over several lines with every
 * notation that is read; or have one mistake; or are plain, as the parser of OpenUI reads them.
 */
export function randomProgram(seed: number, kind: 'right' | 'wrong' | 'plain'): RandomProgram {
  const isWrong = kind === 'wrong'
  const isPlain = kind === 'plain'
  const next = random(seed * 7919 + 13)
  const chance = (share: number) => next() < share
  const count = (most: number) => Math.floor(next() * most)
  const pick = <Item>(list: readonly Item[]): Item => list[count(list.length)]!
  /** The first way is the plain one. */
  const pickWay = <Item>(list: readonly Item[]): Item => (isPlain ? list[0]! : pick(list))
  const statements: string[] = []
  let names = 0
  let mistakes = isWrong ? 1 : 0

  const space = () =>
    isPlain ? pick(['', ' ']) : pick(['', '', ' ', ' ', '\n  ', ' // a "note"\n', '\n\n'])
  const define = ({ text, value }: Written, isVariable = false): Written => {
    const name = `${isVariable ? '$' : ''}v${names++}`
    statements.push(`${name} =${pickWay([' ', ' ', '\n  ', ' # its value\n', ''])}${text}`)
    return { text: name, value }
  }

  const literal = (isInList: boolean): Written => {
    if (mistakes > 0 && chance(0.15)) {
      mistakes--
      // In a list, a comma makes two right values of it. Only their count can be wrong.
      return pick(wrongNumbers.filter(({ text }) => !isInList || !text.includes(',')))
    }
    const size = Math.round(bell(next) * 10 ** count(5)) / pick([1, 1, 10, 100])
    const plain = String(size)
    const ways: Written[] = [
      { value: size, text: plain },
      { value: size, text: plain },
      { value: -size, text: `-${plain}` },
      { value: -size, text: `−${plain}` },
      { value: size, text: `+${plain}` },
      { value: size * 100, text: `${plain}e2` },
      { value: 1200, text: '1_200' },
      { value: 0.5, text: '.5' },
      { value: 15 / 1000, text: '1.5e-2' },
    ]
    return isPlain ? ways[count(3)]! : pick(ways)
  }

  const number = (depth = 0, isInList = false): Written => {
    if (depth > 2 || chance(0.5)) return literal(isInList)
    const form = count(7)
    if (form === 0) return define(number(depth + 1), chance(0.3))
    if (form > 4) return literal(isInList)
    // Not in ( ) of its own.
    const isBare = isInList && form === 2
    const a = number(depth + 1, form === 3 || isBare)
    const x = a.value as number
    const group = ({ text }: Written) => `(${space()}${text}${space()})`
    if (form === 4) return { value: -x, text: `-${group(a)}` }
    const b = number(depth + 1, form === 3 || isBare)
    const y = b.value as number
    if (form === 1) {
      const sign = pick(['+', '-', '*'])
      const value = sign === '+' ? x + y : sign === '-' ? x - y : x * y
      const gap = pickWay([' ', ' ', '\n  ', '\n'])
      return { value, text: `${group(a)}${gap}${sign}${pickWay([' ', '\n'])}${group(b)}` }
    }
    if (form === 2) {
      const variable = define({ text: '"all"', value: 'all' }, true)
      const isAll = chance(0.5)
      const gap = pickWay([' ', '\n  '])
      const text = `${variable.text} == "${isAll ? 'all' : 'one'}"${gap}? ${a.text}${gap}: ${b.text}`
      return { value: isAll ? x : y, text }
    }
    return { value: x + y, text: `@Sum([${a.text},${space()}${b.text}])` }
  }

  const text = (): Written => {
    const value = pick([
      'Web',
      'a "b"',
      "it's",
      '1,200',
      'x = 3',
      '👍 ok',
      'a\\b',
      '# 12%',
      'ü – ö',
    ])
    if (value === 'Web' && chance(0.3)) return { value, text: "'Web'" }
    return { value, text: JSON.stringify(value) }
  }
  const list = (items: Written[]): Written => ({
    value: items.map(({ value }) => value),
    text: `[${space()}${items.map((item) => item.text + space()).join(`,${space()}`)}]`,
  })
  const object = (props: Record<string, Written>): Written => ({
    value: Object.fromEntries(Object.entries(props).map(([key, { value }]) => [key, value])),
    text: `{${Object.entries(props)
      .map(([key, item]) => `${chance(0.2) ? `"${key}"` : key}:${space()}${item.text}`)
      .join(`,${space()}`)}}`,
  })
  const maybe = (written: Written): Written => (chance(0.5) ? define(written) : written)

  const specs: RandomProgram['specs'] = {}
  const chart = (letter: string): string => {
    const title = `${letter} chart`
    const form = count(3)
    if (form === 0) {
      const options = chance(0.5) ? { description: text(), previous: number() } : null
      const value = maybe(number())
      const more = options ? `, ${object(options).text}` : ''
      specs[letter] = {
        type: 'number',
        title,
        format: 'number',
        value: value.value,
        ...(options && {
          description: options.description.value,
          previous: options.previous.value,
        }),
      }
      return `NumberChart("${title}", "number",${space()}${value.text}${more})`
    }
    if (form === 1) {
      const parts = list(
        ['TW', 'US', 'DE'].map((label) =>
          maybe(object({ label: { value: label, text: `"${label}"` }, value: number() })),
        ),
      )
      specs[letter] = { type: 'map', title, format: 'number', parts: parts.value }
      return `MapChart("${title}", "number", ${maybe(parts).text})`
    }
    const x = list(['Mon', 'Tue', 'Wed'].map((day) => ({ value: day, text: `"${day}"` })))
    const series = list(
      ['One', 'Two'].slice(count(2)).map((name) =>
        maybe(
          object({
            name: { value: name, text: `"${name}"` },
            values: maybe(list([number(0, true), { value: null, text: 'null' }, number(0, true)])),
          }),
        ),
      ),
    )
    const stacked = chance(0.3)
    specs[letter] = {
      type: 'bar',
      title,
      format: 'number',
      x: x.value,
      series: series.value,
      ...(stacked && { stacked }),
    }
    const more = stacked ? ', {stacked: true}' : ''
    return `BarChart("${title}", "number", ${maybe(x).text}, ${series.text}${more})`
  }

  const children = ['A', 'B', 'C'].slice(0, 1 + count(3)).map((letter) => {
    const call = chart(letter)
    if (chance(0.3)) return call
    statements.push(`chart${letter} = ${call}`)
    return `chart${letter}`
  })
  // A name can be used before or after its statement.
  const order = statements.map((statement) => ({ statement, at: next() }))
  order.sort((a, b) => a.at - b.at)
  const root = `root = Stack([${children.join(', ')}])`
  const lines = [root, ...order.map(({ statement }) => statement)]
  if (mistakes > 0) {
    const place = 1 + count(lines.length - 1)
    const line = lines[place] ?? lines[0]!
    const spoiled = pick([
      `${line}, 5`,
      `${line} 5`,
      line.replace(/[\])}](?=[^\])}]*$)/, ''),
      `${line}\n  * `,
      line.replace('=', '= ~'),
      line.replace(/=[^]*/, '='),
      `${line} ]`,
    ])
    lines[lines[place] === undefined ? 0 : place] = spoiled === line ? `${line} 5` : spoiled
  }
  const program = lines.join(pickWay(['\n', '\n\n', '\n# next\n']))
  const isInBlock = !isPlain && chance(0.3)
  return {
    source: isInBlock
      ? `Here's 1 "answer:\n\`\`\`openui-lang\n${program}\n\`\`\`\nIt says:\n- 3 of 4`
      : program,
    specs,
    isWrong,
  }
}
