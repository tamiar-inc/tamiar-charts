import { bell, random } from '../demo/story.ts'

export type RandomProgram = {
  source: string
  /** Of each chart, by the first letter of its title. */
  specs: Record<string, Record<string, unknown>>
}

/** What is meant, and how it is written wrong. */
const wrongValues: [value: number, text: string][] = [
  [1200, '1,200'],
  [1_048_200.5, '1,048,200.50'],
  [1.5, '1,5'],
  [1200, '1 200'],
  [1200, "1'200"],
  [1200, '1_200'],
  [1200, '1.200.000'],
  [48_000, '48k'],
  [0.12, '12%'],
  [5, '$5'],
  [5, '+5'],
  [0.5, '.5'],
  [-5, '–5'],
  [-5, '−5'],
  [-5, '- 5'],
  [500, '~500'],
  [7, '7 of 9'],
  [12, '12 +'],
  [3, '3 "a"'],
  [4470, '4500-30'],
  [4470, '4500 - 30'],
  [150, '4500/30'],
  [3, '10//3'],
  [2026, '2026-01'],
  [7, '(7)'],
  [7, '@Sum([5, 2])'],
  [7, 'Sum(5, 2)'],
  [7, '$total'],
  [7, 'rows.total'],
  [7, 'rows'],
  [7, 'other'],
  [7, 'nowhere'],
  [7, '$total == "all" ? 7 : 8'],
  [7, '@Each(rows, "r", r.v)'],
  [7, 'Query("orders", {})'],
]

/**
 * Programs with charts, nested, in any order, among statements that no chart uses. A wrong one has
 * one value that is not finished data.
 */
export function randomProgram(seed: number, kind: 'right' | 'wrong'): RandomProgram {
  const next = random(seed * 7919 + 13)
  const chance = (share: number) => next() < share
  const count = (most: number) => Math.floor(next() * most)
  const pick = <Item>(list: readonly Item[]): Item => list[count(list.length)]!
  const several = <Item>(least: number, most: number, make: (index: number) => Item) =>
    Array.from({ length: least + count(most - least + 1) }, (_, index) => make(index))

  /** Holds the place of the mistake until the text is written. */
  let mistake: (typeof wrongValues)[number] | undefined
  const marked: { parent: Record<string | number, unknown>; key: string | number }[] = []

  const statements: string[] = []
  let names = 0
  const space = () => pick(['', '', ' ', ' ', '\n  ', ' // a 5" note\n', ' # it is [1\n'])

  const text = (value: string) => {
    if (chance(0.7)) return JSON.stringify(value)
    if (chance(0.5)) return `'${value.replace(/[\\']/g, (sign) => `\\${sign}`)}'`
    return `"${value.replace(/[\\"]/g, (sign) => `\\${sign}`).replace('a', String.raw`\u0061`)}"`
  }
  const number = (value: number) => pick([String(value), String(value), value.toExponential()])

  const write = (value: unknown, parent?: object, key?: string | number): string => {
    const isMistake = marked.some((own) => own.parent === parent && own.key === key)
    let written = isMistake ? mistake![1] : ''
    if (!isMistake) {
      if (typeof value === 'number') written = number(value)
      else if (typeof value === 'string') written = text(value)
      else if (typeof value !== 'object' || value === null) written = String(value)
      else {
        const isList = Array.isArray(value)
        const items = Object.entries(value).map(([own, item], index) => {
          const name = /^[a-z]\w*$/i.test(own) && chance(0.8) ? own : text(own)
          const isOwn = isList ? index : own
          return (isList ? '' : `${name}:${space()}`) + write(item, value, isOwn)
        })
        written = brackets(isList ? '[]' : '{}', items, isList && isUnclearIn(value))
      }
    }
    if (parent === undefined || !chance(typeof value === 'object' ? 0.25 : 0.06)) return written
    const name = `v${names++}`
    statements.push(`${name} =${pick([' ', '', '\n  ', ' # its value\n'])}${written}`)
    return name
  }
  /** 1,200 is only known to be one number among values with a space after their commas. */
  const isUnclearIn = (list: unknown[]) =>
    marked.some((own) => own.parent === (list as unknown) && mistake![1].includes(','))
  const brackets = ([open, close]: string, items: string[], isSpaced = false) => {
    if (items.length === 0) return open + space() + close
    const isCompact = !isSpaced && chance(0.3)
    const comma = () => `,${isCompact ? '' : pick([' ', ' ', '\n  ', ' // next\n'])}`
    const all = items.reduce((all, item) => all + comma() + item)
    return open + space() + all + (chance(0.1) ? ',' : '') + space() + close
  }

  const size = () =>
    ((chance(0.1) ? -1 : 1) * Math.round(bell(next) * 10 ** count(5))) / pick([1, 1, 10, 100]) || 0
  const share = () => Math.abs(size()) + 1
  const label = (index: number) =>
    `${pick(['Pro', "it's a", 'a \\ "b"', '見 {1', 'x = [2'])} ${index}`
  const format = () => pick(['number', 'compact', 'currency:USD'])

  const shapes: Record<string, () => { args: Record<string, unknown>; options: object }> = {
    NumberChart: () => ({
      args: { value: size() },
      options: pick([{}, { previous: size() }, { trend: several(2, 6, size) }]),
    }),
    LineChart: () => {
      const x = several(2, 7, (index) => `2026-0${index + 1}`)
      const values = () => x.map(() => (chance(0.1) ? null : size()))
      const series = several(1, 3, (index) => ({ name: label(index), values: values() }))
      return {
        args: { x, series },
        options: pick([
          {},
          { incomplete: 1, xLabel: 'Month' },
          { references: [{ label: 'Goal', value: size() }], colors: { [series[0]!.name]: 2 } },
        ]),
      }
    },
    PieChart: () => ({
      args: { parts: several(1, 5, (index) => ({ label: label(index), value: share() })) },
      options: pick([{}, { legend: true }]),
    }),
    HeatmapChart: () => {
      const [x, y] = [several(2, 4, label), several(1, 3, label)]
      return { args: { x, y, values: y.map(() => x.map(share)) }, options: {} }
    },
    MetricTreeChart: () => {
      const nodes = several(2, 6, (index) => ({
        id: `m${index}`,
        label: label(index),
        ...(chance(0.5) && { sublabel: pick(['Last 30 days', '每位用戶']) }),
        value: chance(0.2) ? null : size(),
        ...(chance(0.3) && { previous: size(), format: format() }),
      }))
      const links = nodes.slice(1).flatMap(({ id }, index) => {
        const targets = new Set(several(1, 2, () => count(index + 1)))
        const kind = pick(['component', 'driver'])
        return [...targets].map((target) => ({ source: id, target: `m${target}`, kind }))
      })
      return {
        args: { nodes, links },
        options: pick([{}, { direction: 'right' }, { compareLabel: 'Before', legend: true }]),
      }
    },
    TableChart: () => {
      const columns = [{ label: 'Name' }, { label: 'Size', format: 'number' }, { label: 'New' }]
      const rows = several(1, 4, (index) => [label(index), size(), chance(0.2) ? null : size()])
      return { args: { columns, rows }, options: {} }
    },
  }

  /** All places for a number: where one is, or null. */
  const numbersIn = (value: object): typeof marked =>
    Object.entries(value).flatMap(([key, item]) => {
      const parent = value as Record<string, unknown>
      if (typeof item === 'object' && item !== null) return numbersIn(item as object)
      const own = Array.isArray(value) ? Number(key) : key
      return (typeof item === 'number' || item === null) && key !== 'incomplete'
        ? [{ parent, key: own }]
        : []
    })

  const specs: RandomProgram['specs'] = {}
  const charts = several(1, 3, (index) => {
    const name = pick(Object.keys(shapes))
    const { args, options } = shapes[name]!()
    const title = `${'ABC'[index]} ${label(index)}`
    const given: Record<string, unknown> = { title, format: format(), ...args }
    return { name, given, options }
  })
  if (kind === 'wrong') {
    const { given, options } = pick(charts)
    const place = pick([...numbersIn(given), ...numbersIn(options)])
    // As the only item of a list, a number with a comma could also be two.
    const isAlone = Array.isArray(place.parent) && place.parent.length === 1
    mistake = pick(wrongValues.filter(([, text]) => !isAlone || !text.includes(',')))
    marked.push(place)
    place.parent[place.key] = mistake[0]
  }

  const children = charts.map(({ name, given, options }) => {
    const args = Object.entries(given).map(([key, value]) => write(value, given, key))
    const isUnclear = marked.some(({ parent }) => parent === given)
    if (Object.keys(options).length > 0) args.push(write(options, {}))
    const { title } = given as { title: string }
    specs[title[0]!] = { ...given, ...options }
    const call = `${name}${brackets('()', args, isUnclear)}`
    if (chance(0.3)) return call
    const own = `chart${names++}`
    statements.push(`${own} = ${call}`)
    return chance(0.2) ? `$total == "all" ? ${own} : null` : own
  })
  // Whatever these do is no matter for charts.
  statements.push(
    '$total = "all"',
    'rows = Query("orders", {range: $total}, {total: 5})',
    `other = Text("LineChart(1, 2) for " + @Count(rows) - 4500-30 * 12%)`,
  )
  const order = statements.map((statement) => ({ statement, place: next() }))
  const rest = order.sort((a, b) => a.place - b.place).map(({ statement }) => statement)
  const first = `root = Stack(${brackets('[]', [...children, 'other'])})`
  if (chance(0.8)) rest.unshift(first)
  else rest.push(first)
  const program = rest.join(pick(['\n', '\n\n', '\n// It\'s "the next"\n']))
  const messages = [program, program, `Here's it:\n${program}\n\nIt's "all".`]
  const source = pick([...messages, `Here:\n\`\`\`openui\n${program}\n\`\`\`\nDone.`])
  return { source: chance(0.2) ? source.replaceAll('\n', '\r\n') : source, specs }
}
