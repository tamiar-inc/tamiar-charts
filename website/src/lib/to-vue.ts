// Build time only.
import { format } from 'oxfmt'
import type { ChartSpec } from '../../../src/schema/index.ts'
import { componentName } from './to-jsx.ts'

/** The code that draws a spec in Vue. */
export async function toVue({ type, ...props }: ChartSpec): Promise<string> {
  const name = componentName(type)
  const attributes = Object.entries(props).map(([key, value]) => {
    const attribute = key.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    if (value === true) return attribute
    if (typeof value === 'string') return `${attribute}="${escape(value)}"`
    return `:${attribute}="${escape(JSON.stringify(value))}"`
  })
  const source = `<script setup>
import { ${name} } from '@tamiar/charts/vue'
</script>

<template><${name} ${attributes.join(' ')} /></template>`
  const { code, errors } = await format('example.vue', source, {
    singleQuote: true,
    semi: false,
    printWidth: 80,
  })
  if (errors.length > 0) throw new Error(`${errors[0]!.message}\n${source}`)
  return code.trimEnd()
}

/** Only what would end the attribute or be read as something else, so that it stays easy to read. */
const escape = (text: string) => text.replaceAll(/&(?=#?\w+;)/g, '&amp;').replaceAll('"', '&quot;')
