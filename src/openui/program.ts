import type { Library } from '@openuidev/react-lang'
import type { Issue } from '../core/issue.ts'
import { findLostValues } from './lost-values.ts'
import { readStatement, type Statement } from './statement.ts'
import { blocksOf, type Token, tokensOf } from './tokens.ts'

export type Progress = {
  /** Nothing can change anymore. */
  isComplete: boolean
  /** What is there so far would be drawn wrong, or in another way than in the end. */
  mustWait: boolean
  /** The `$variables` it reads, and those of them that the program does not set. */
  variables: string[]
  unset: string[]
  /** The statements with a Query it reads. */
  queries: string[]
  issue: Issue | undefined
}

export type Program = {
  /** What has been read and cannot change. */
  text: string
  /**
   * Of a component and all that its statement uses, e.g. `sales`, or `root.2` when it is written
   * inside of another one; of the whole program without an id.
   */
  progressOf: (id?: string) => Progress
  /** What the value of each `$variable` is made of. */
  state: Record<string, string>
  /** What is wrong with a program that is complete. */
  issues: Issue[]
  /** Statements that nothing uses, so that they are not shown. */
  unused: string[]
}

/** Lines like `my-data = …` between statements, which OpenUI would not read, or as another name. */
function misnamed(tokens: Token[]): Issue[] {
  return tokens.flatMap(({ breaks }, start) => {
    if (breaks === 0 || tokens[start]!.raw === '`') return []
    const first = /^(?:const|let|var)$/.test(tokens[start]!.raw) ? start + 1 : start
    let end = first + 1
    while (tokens[end]?.isGlued && tokens[end]!.raw !== '=') end++
    if (tokens[end]?.raw !== '=' || tokens[end]!.breaks > 0) return []
    const word = (from: number) =>
      tokens
        .slice(from, end)
        .map(({ raw }) => raw)
        .join('')
    const path = first === start ? word(start) : `${tokens[start]!.raw} ${word(first)}`
    return {
      path,
      message: `${path} = … is not a statement`,
      fix: 'Begin it with a name of letters, digits and _, e.g. sales_2026 = …',
    }
  })
}

/** The library is only needed to know how many arguments its components take. */
export function readProgram(source: string, isStreaming: boolean, library?: Library): Program {
  const statements = new Map<string, Statement>()
  /** Of no statement in particular. */
  const others: Issue[] = []
  // Half of the end of a code block is nothing yet.
  const given = isStreaming ? source.replace(/\n[ \t]*`{1,2}$/, '\n') : source
  for (const { text, isInBlock, isOver } of blocksOf(given)) {
    const tokens = tokensOf(text)
    // It can still turn into ==, which starts no statement.
    if (isStreaming && !isOver && tokens.at(-1)?.raw === '=') tokens.pop()
    const starts = tokens.flatMap(({ type, raw, breaks }, index) =>
      type === 'name' && breaks > 0 && raw[0] !== '@' && tokens[index + 1]?.raw === '='
        ? [index]
        : [],
    )
    if (!isInBlock) others.push(...misnamed(tokens.slice(0, starts[0])))
    starts.forEach((start, index) => {
      const path = tokens[start]!.raw
      const end = starts[index + 1]
      const isOpen = isStreaming && !isOver && end === undefined
      const own = tokens.slice(start + 2, end)
      const statement = readStatement(path, own, { isOpen, isInBlock, library })
      if (!isInBlock) others.push(...misnamed(own.slice(statement.end)))
      if (statements.has(path)) {
        others.push({
          path,
          message: `${path} is defined twice`,
          fix: 'Give every statement a name of its own.',
        })
      }
      if (index === 0 && start > 0 && isInBlock) {
        const message = `${tokens[0]!.raw} stands before the first statement`
        statement.issues.push({ path, message, fix: 'Begin with root = …' })
      }
      statements.set(path, statement)
    })
  }

  const isMissing = (name: string, after: string[] = []): boolean => {
    const { text, names } = statements.get(name) ?? {}
    if (text === undefined) return true
    // Another name for something that is missing is missing too.
    const isAlias = names!.has(text) && !after.includes(name)
    return !text || (isAlias && isMissing(text, [...after, name]))
  }
  /** The parser drops a name from a list if it stands for null. */
  const isNull = (name: string, after: string[] = []): boolean => {
    const { text } = statements.get(name) ?? {}
    return text === 'null' || (!!text && !after.includes(name) && isNull(text, [...after, name]))
  }
  for (const own of statements.values()) {
    own.text = own.text.replace(/\0(\w+|\$\w+)\0/g, (_, name: string) =>
      isNull(name) ? 'null' : name,
    )
  }
  const loopNames = new Set([...statements.values()].flatMap((own) => [...own.loopNames]))
  for (const [path, own] of statements) {
    if (own.issues.length > 0) continue
    for (const name of own.loopNames) {
      if (!statements.has(name)) continue
      own.issues.push({
        path,
        message: `@Each in ${path} calls its items ${name}, which is a statement already`,
        fix: 'Give the items another name, there and in the template.',
      })
    }
    if (isStreaming) continue
    for (const name of own.names) {
      // Variables can also come from the host or a form.
      if (statements.has(name) || name.startsWith('$')) continue
      own.issues.push({
        path,
        message: `${path} uses ${name}, which is not defined`,
        fix: loopNames.has(name)
          ? `${name} only exists inside of its @Each. Write this value there, in the template.`
          : `Add a statement ${name} = …, or use the name of another one.`,
      })
    }
  }

  /** A statement, or a call inside of it, and all statements that it uses. */
  const reach = (id: string | undefined): Statement[] => {
    const name = id?.split('.')[0]
    if (name === undefined || !statements.has(name)) return [...statements.values()]
    const own = statements.get(name)!
    const names = (id !== name && own.calls.get(id!)) || own.names
    const found = new Set([own])
    const follow = (next: string) => {
      const used = statements.get(next)
      if (!used || found.has(used)) return
      found.add(used)
      used.names.forEach(follow)
    }
    names.forEach(follow)
    if (names === own.names) return [...found]
    found.delete(own)
    return [{ ...own, names }, ...found]
  }
  /** An item that is not there yet would leave its place to the next one. */
  const hasGap = (list: string[]) => {
    const missing = list.findIndex((name) => name !== '' && isMissing(name))
    return missing >= 0 && list.slice(missing + 1).some((name) => name === '' || !isMissing(name))
  }
  /** OpenUI only knows the variables above when it sets one, so they are written in that order. */
  const ordered = new Set<string>()
  const begun = new Set<string>()
  const place = (name: string) => {
    const statement = statements.get(name)
    if (!statement || ordered.has(name)) return
    if (begun.has(name)) {
      statement.issues.push({
        path: name,
        message: `${name} uses itself`,
        fix: `Give ${name} a value that does not need ${name}.`,
      })
      return
    }
    begun.add(name)
    for (const next of statement.names) place(next)
    ordered.add(name)
  }
  for (const name of statements.keys()) place(name)
  const variables = [...ordered].filter((name) => name.startsWith('$'))
  for (const name of variables) {
    const tool = reach(name).find((own) => own.tool)?.tool
    if (!tool) continue
    statements.get(name)!.issues.push({
      path: name,
      message: `${name} is set before the ${tool} it uses has an answer`,
      fix: `Use the ${tool} where the value is needed, not in a $variable.`,
    })
  }

  const settled = new Set<string>()
  for (const name of ordered) {
    const { text, isOpen, issues, names } = statements.get(name)!
    const isReady = (used: string) =>
      settled.has(used) || (used[0] === '$' && !statements.has(used))
    if (text && !isOpen && issues.length === 0 && [...names].every(isReady)) settled.add(name)
  }
  if ([...settled].some((name) => statements.get(name)!.computes)) {
    const known = [...settled].map((name) => ({ name, text: statements.get(name)!.text }))
    for (const [name, loss] of findLostValues(known)) {
      statements.get(name)!.issues.push({ path: name, ...loss })
    }
  }

  const root = statements.has('root') ? new Set(reach('root')) : null
  const issues = [...others, ...[...statements.values()].flatMap((own) => own.issues)]
  // What has no end yet can only be the end of the text.
  const isOpen = (name: string) => statements.get(name)!.isOpen
  const names = [...new Set([...variables, ...statements.keys()])]
  const written = [...names.filter((name) => !isOpen(name)), ...names.filter(isOpen)].filter(
    (name) => statements.get(name)!.text,
  )
  const textOf = (name: string) => `${name} = ${statements.get(name)!.text}`
  /** A variable knows no variable that is written after it. */
  const stateOf = (variable: string) => {
    const used = reach(variable)
    const known = written.slice(0, written.indexOf(variable) + 1)
    return written
      .filter((name) => used.includes(statements.get(name)!))
      .filter((name) => !name.startsWith('$') || known.includes(name))
      .map(textOf)
      .join('\n')
  }
  return {
    // Without any statement, OpenUI says what is wrong.
    text: statements.size > 0 ? written.map(textOf).join('\n') : source,
    state: Object.fromEntries(variables.map((name) => [name, stateOf(name)])),
    progressOf(id) {
      const name = id?.split('.')[0]
      const used = reach(id)
      const names = new Set(used.flatMap((own) => [...own.names]))
      const isComplete =
        !isStreaming ||
        (used.every(({ isOpen, tool }) => !isOpen && !tool) &&
          ![...names].some((own) => isMissing(own)))
      const isUnsure =
        used.some(({ computes, tool }) => computes || tool) ||
        // Options stand at the end of a call.
        (!!name && statements.get(name)?.openCalls.has(id!))
      return {
        isComplete,
        mustWait: !isComplete && (!!isUnsure || used.some(({ lists }) => lists.some(hasGap))),
        variables: [...names].filter((own) => own.startsWith('$')),
        unset: [...names].filter((own) => own.startsWith('$') && !statements.has(own)),
        queries: [...names].filter((own) => statements.get(own)?.tool === 'Query'),
        issue: used.flatMap((own) => own.issues)[0],
      }
    },
    issues: isStreaming ? [] : issues,
    // What a statement with an error uses is not known.
    unused:
      isStreaming || !root || issues.length > 0
        ? []
        : [...statements].flatMap(([name, own]) =>
            root.has(own) || name.startsWith('$') ? [] : [name],
          ),
  }
}
