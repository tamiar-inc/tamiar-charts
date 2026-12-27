import type { ChartConfig } from '../../src/core/config.ts'
import type { LineChartProps, Theme } from '../../src/index.ts'

/** What a page shows, for every framework. */
export type Scene = {
  /** Providers around all charts, the outer one first. */
  providers: ChartConfig[]
  charts: { props: LineChartProps; hasCounter?: boolean }[]
}

/** A page of one framework, in a browser. */
export type Page = {
  /** Changes the scene as a user of the framework does: in place where that is seen, else a copy. */
  change: (edit: (scene: Scene) => void) => Promise<void>
  /** Waits until the framework is done with what this causes. */
  act: (cause: () => void) => Promise<void>
  unmount: () => Promise<void>
}

/** A framework that the contract runs with; `hasCounter` is a button in `actions` that counts. */
export type Framework = {
  /** More keys that must change nothing in it. */
  strayKeys?: object
  open: (container: HTMLElement, scene: Scene, onServerHtml?: boolean) => Promise<Page>
  /** On a server. */
  toHtml: (scene: Scene) => Promise<string>
}

const theme: Theme = { color1: { light: '#123456', dark: '#abcdef' }, border: '#ccc' }

export const line = (): LineChartProps => ({
  x: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Web', values: [1, null, 3] },
    { name: 'App', values: [4, 5, 6] },
  ],
})

/** What a model may write into a spec, although no chart has it. */
export const strayKeys = {
  innerHTML: '<img src=x class=stray>',
  textContent: 'stray',
  outerHTML: '<i class=stray></i>',
  dangerouslySetInnerHTML: { __html: '<img src=x class=stray>' },
  children: 'stray',
  onclick: 'stray()',
  onClick: 'stray()',
  onMouseenter: ['stray()'],
  '.innerHTML': 'stray',
  '^onclick': 'stray()',
  'a b': 'stray',
  '"><i class=stray>': 'stray',
  // Svelte
  onselect: 'stray()',
  '{@html}': '<img src=x class=stray>',
  $$slots: { default: 'stray', actions: 'stray' },
  $$events: { click: 'stray()', select: ['stray()'] },
  $$legacy: true,
  'bind:this': 'stray',
  'bind:innerHTML': '<img src=x class=stray>',
  'use:stray': 'stray',
  'class:stray': true,
  'style:color': 'red',
  'on:click': 'stray()',
  'transition:stray': 'stray',
  // Solid
  'prop:innerHTML': '<img src=x class=stray>',
  'attr:onclick': 'stray()',
  'bool:hidden': true,
  'oncapture:click': 'stray()',
  $$click: 'stray()',
  classList: { stray: true },
  // Names of the wrappers
  component: 'stray',
  given: { title: 'stray' },
  style: { position: 'fixed', inset: 0 },
  id: 'stray',
  role: 'presentation',
  'aria-hidden': 'true',
  'data-stray': 'stray',
}

/** A page that a server sends and the browser takes over. */
export const served = (): Scene => ({
  providers: [{ theme, mode: 'dark', locale: 'de-DE', text: { showTable: 'Tabelle' } }],
  charts: [
    { props: { ...line(), title: 'First' }, hasCounter: true },
    { props: { ...line(), title: 'Second' } },
  ],
})
