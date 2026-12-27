import { nameOf, positionalProps } from '../../src/openui/arrange.ts'
import type { ChartSpec } from '../../src/index.ts'

const print = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(print).join(', ')}]`
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  const props = Object.entries(value).filter(([, item]) => item !== undefined)
  const name = (key: string) => (/^[a-z]\w*$/i.test(key) ? key : JSON.stringify(key))
  return `{${props.map(([key, item]) => `${name(key)}: ${print(item)}`).join(', ')}}`
}

/**
 * A spec in OpenUI Lang: with the data inside of the call, or in statements after it, as models are
 * told to write it, or in the opposite order.
 */
export function writeProgram(
  spec: ChartSpec,
  style: 'inline' | 'after' | 'backwards' = 'after',
): string {
  const { type, ...props } = spec as { type: ChartSpec['type'] } & Record<string, unknown>
  const data: string[] = []
  const define = (name: string, value: string) => {
    data.push(`${name} = ${value}`)
    return name
  }
  const keys = positionalProps(type)
  const args = keys.map((key) => {
    const value = props[key] ?? null
    if (style === 'inline' || typeof value !== 'object' || value === null) return print(value)
    if (key !== 'series' || !Array.isArray(value)) return define(key, print(value))
    const items = value.map((item, index) => define(`series${index + 1}`, print(item)))
    return `[${items.join(', ')}]`
  })
  const options = Object.entries(props).filter(([key]) => !keys.includes(key))
  if (options.length > 0) args.push(print(Object.fromEntries(options)))
  if (style === 'backwards') data.reverse()
  const call = `chart = ${nameOf(type)}(${args.join(', ')})`
  return ['root = Stack([chart])', call, ...data].join('\n')
}
