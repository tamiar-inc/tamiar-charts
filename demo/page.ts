import type { ChartProps, ChartType } from '../src/index.ts'
import type { ThemeMode, Theme } from '../src/index.ts'
import * as themes from '../src/themes/index.ts'
import { large, stories, type Story } from './stories.ts'

/** What the gallery of every framework shows, by the query of its address. */
const query = new URLSearchParams(location.search)
const type = (query.get('type') ?? 'line') as ChartType
/** Of the page; the charts follow it unless they have a mode. */
const scheme = query.get('scheme') ?? 'light'
const presets: Record<string, Theme> = { ...themes }
const theme = query.get('theme') ?? 'classic'
const mode = query.get('mode') ?? 'page'
document.documentElement.style.colorScheme = scheme

export const config = {
  locale: query.get('locale') ?? 'en-US',
  theme: presets[theme],
  mode: mode === 'page' ? undefined : (mode as ThemeMode),
}

export const isPlaying = query.has('play')

/** One chart of its own, for tests: ?spec={"type":"line",...} */
const spec = query.get('spec')
export const shown: Story[] = spec
  ? [{ name: 'spec', chart: JSON.parse(spec) as ChartProps }]
  : query.has('large')
    ? large
    : stories[type]

const link = (changes: Record<string, string>) => {
  const next = new URLSearchParams(query)
  for (const [key, value] of Object.entries(changes)) next.set(key, value)
  return `?${next}`
}

type Link = { text: string; href: string; isChosen?: boolean }

const choices = (name: string, values: string[], chosen: string): Link[] =>
  values.map((value) => ({
    text: value,
    href: link({ [name]: value }),
    isChosen: value === chosen,
  }))

export const typeLinks = choices('type', Object.keys(stories), type)

const galleries = { React: '/', Vue: '/vue/', Svelte: '/svelte/', Solid: '/solid/' }

/** Each with what it is about. */
export const otherLinks: { label?: string; links: Link[] }[] = [
  {
    links: Object.entries(galleries).map(([text, path]) => ({
      text,
      href: path + location.search,
      isChosen: path === location.pathname,
    })),
  },
  { label: 'Page', links: choices('scheme', ['light', 'dark'], scheme) },
  { label: 'Theme', links: choices('theme', Object.keys(presets), theme) },
  { label: 'Mode', links: choices('mode', ['page', 'light', 'dark', 'system'], mode) },
  {
    links: [
      { text: 'play streaming', href: link({ play: '1' }) },
      { text: 'large', href: '?large' },
      { text: 'OpenUI answers', href: '/openui/' },
    ],
  },
]
