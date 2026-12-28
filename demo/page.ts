import type { ChartProps, ChartType, Theme, ThemeMode } from '../src/index.ts'
import * as themes from '../src/themes/index.ts'
import { large, stories, type Story } from './stories.ts'

type Group = { title: string; stories: Story[] }

const states = new Set(['empty', 'loading', 'error', 'invalid'])

/** Everyday charts first, what tests a chart after them. */
const groupTitles = ['Examples', 'Narrow', 'States', 'Streaming']

function titleOf({ name, width = Infinity, streamed }: Story): string {
  if (streamed !== undefined) return 'Streaming'
  if (states.has(name)) return 'States'
  return width < 400 ? 'Narrow' : 'Examples'
}

const inGroups = (shown: Story[]): Group[] =>
  groupTitles
    .map((title) => ({ title, stories: shown.filter((story) => titleOf(story) === title) }))
    .filter((group) => group.stories.length > 0)

/** Made once, so that frameworks keep the charts while a setting changes. */
const groupsOf = {
  ...(Object.fromEntries(
    Object.entries(stories).map(([type, shown]) => [type, inGroups(shown)]),
  ) as Record<ChartType, Group[]>),
  large: inGroups(large),
}

const { primer, ...others } = themes
/** The default first. */
export const presets: Record<string, Theme> = { primer, ...others }

/** What the gallery of every framework shows, by the query of its address. */
function readPage() {
  const query = new URLSearchParams(location.search)
  const settings = {
    /** Of the page; the charts follow it unless they have a mode. */
    scheme: query.get('scheme') ?? 'light',
    theme: query.get('theme') ?? 'primer',
    mode: query.get('mode') ?? 'page',
    locale: query.get('locale') ?? 'en-US',
  }
  const { theme, mode, locale } = settings
  const view: keyof typeof groupsOf = query.has('large')
    ? 'large'
    : ((query.get('type') ?? 'line') as ChartType)
  /** One chart of its own without a menu, for tests: ?spec={"type":"line",...} */
  const spec = query.get('spec')
  return {
    view,
    isAlone: spec !== null,
    settings,
    groups: spec
      ? inGroups([{ name: 'spec', chart: JSON.parse(spec) as ChartProps, width: 560 }])
      : groupsOf[view],
    isPlaying: query.has('play'),
    config: {
      locale,
      theme: presets[theme],
      mode: mode === 'page' ? undefined : (mode as ThemeMode),
    },
  }
}

let page = readPage()
const listeners = new Set<() => void>()

export const currentPage = () => page

export function onPageChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The address of this page with other settings; null takes one away. */
export function link(changes: Record<string, string | null>): string {
  const next = new URLSearchParams(location.search)
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key)
    else next.set(key, value)
  }
  return `?${next}`
}

function update(): void {
  page = readPage()
  for (const listener of listeners) listener()
}

/** Settings change without loading the page again, so it stays where it was scrolled to. */
document.addEventListener('click', (event) => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const anchor = (event.target as Element).closest('a')
  if (!anchor?.getAttribute('href')?.startsWith('?')) return
  event.preventDefault()
  const { view } = page
  history.pushState(null, '', anchor.href)
  update()
  if (anchor.hash) document.querySelector(anchor.hash)?.scrollIntoView()
  else if (page.view !== view) scrollTo(0, 0)
})
window.addEventListener('popstate', update)
