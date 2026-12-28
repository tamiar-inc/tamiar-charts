import { type ChartType, specSchemas } from '../src/schema/specs.ts'
import { themeStyle } from '../src/core/theme.ts'
import { type Child, h } from '../src/view/element.ts'
import { patchChildren } from '../src/view/patch.ts'
import { dropdownMenu } from './dropdown-menu.ts'
import { currentPage, link, onPageChange, presets } from './page.ts'
import './shell.css'

const frameworks = { React: '/', Vue: '/vue/', Svelte: '/svelte/', Solid: '/solid/' }

/** Every type is in one, in the order of the menu. */
const topics: Record<ChartType, string> = {
  line: 'Trends',
  area: 'Trends',
  bar: 'Trends',
  slope: 'Trends',
  pie: 'Shares',
  donut: 'Shares',
  'proportion-bar': 'Shares',
  map: 'Shares',
  scatter: 'Distribution',
  boxplot: 'Distribution',
  histogram: 'Distribution',
  heatmap: 'Distribution',
  funnel: 'Users',
  'retention-heatmap': 'Users',
  'retention-curve': 'Users',
  'lifecycle-bar': 'Users',
  sankey: 'Users',
  'funnel-flow': 'Users',
  kpi: 'Metrics',
  'metric-tree': 'Metrics',
  tree: 'Metrics',
  network: 'Metrics',
  table: 'Metrics',
}

const words = (name: string) =>
  (name === 'kpi' ? 'KPI' : name[0]!.toUpperCase() + name.slice(1)).replace('-', ' ')

const anchor = (href: string, isChosen: boolean, content: Child) =>
  h('a', { href, 'aria-current': isChosen ? 'true' : undefined }, content)

const labelled = (label: string, content: Child) =>
  h(
    'div',
    { key: label, class: 'choice', role: 'group', 'aria-label': label },
    h('span', null, label),
    content,
  )

const choice = (label: string, ...links: Child[]) =>
  labelled(label, h('div', { class: 'segments' }, links))

function setting(
  label: string,
  name: keyof ReturnType<typeof currentPage>['settings'],
  texts: Record<string, string>,
) {
  const chosen = currentPage().settings[name]
  return choice(
    label,
    Object.entries(texts).map(([value, text]) =>
      anchor(link({ [name]: value }), value === chosen, text),
    ),
  )
}

const swatches = ['--tc-c1', '--tc-c2', '--tc-c3', '--tc-c4']

function themeChoice() {
  const { theme: chosen } = currentPage().settings
  return labelled(
    'Theme',
    dropdownMenu(
      'theme-menu',
      'Theme',
      Object.entries(presets).map(([name, theme]) => ({
        href: link({ theme: name }),
        isChosen: name === (presets[chosen] ? chosen : 'primer'),
        content: [
          h(
            'span',
            { class: 'swatches', style: themeStyle(theme, undefined) },
            swatches.map((color) => h('i', { style: { background: `var(${color})` } })),
          ),
          words(name),
        ],
      })),
    ),
  )
}

function streamingChoice() {
  const { groups, isPlaying } = currentPage()
  if (!groups.some(({ title }) => title === 'Streaming')) return null
  return choice(
    'Streaming',
    anchor(link({ play: null }), !isPlaying, 'Paused'),
    anchor(`${link({ play: '1' })}#Streaming`, isPlaying, 'Play'),
  )
}

function menu() {
  const { view } = currentPage()
  const show = (type: string) => link({ type, large: null })
  const types = Object.keys(topics) as ChartType[]
  return [
    h('strong', null, 'Tamiar Charts'),
    h(
      'div',
      { class: 'segments', role: 'group', 'aria-label': 'Framework' },
      Object.entries(frameworks).map(([name, path]) =>
        anchor(path + location.search, path === location.pathname, name),
      ),
    ),
    h(
      'nav',
      { 'aria-label': 'Charts' },
      [...new Set(Object.values(topics))].map((topic) => [
        h('p', null, topic),
        types
          .filter((type) => topics[type] === topic)
          .map((type) => anchor(show(type), type === view, words(type))),
      ]),
      h('p', null, 'More'),
      anchor(link({ large: '' }), view === 'large', '50,000 points'),
      anchor('/openui/', false, 'OpenUI answers'),
    ),
  ]
}

function heading() {
  const { view, groups } = currentPage()
  const [title, lead] =
    view === 'large'
      ? ['50,000 points', 'How fast large data is']
      : [words(view), specSchemas[view].description]
  return [
    h('div', { class: 'title' }, h('h1', null, title), h('p', null, lead)),
    h(
      'nav',
      { 'aria-label': 'On this page' },
      groups.map(({ title, stories }) =>
        h('a', { href: `#${title}` }, title, h('small', null, stories.length)),
      ),
    ),
    h(
      'div',
      { class: 'settings' },
      setting('Page', 'scheme', { light: 'Light', dark: 'Dark' }),
      setting('Charts', 'mode', {
        page: 'Like page',
        light: 'Light',
        dark: 'Dark',
        system: 'System',
      }),
      themeChoice(),
      setting('Locale', 'locale', { 'en-US': 'en-US', 'zh-TW': 'zh-TW', 'de-DE': 'de-DE' }),
      streamingChoice(),
    ),
  ]
}

const sidebar = document.createElement('aside')
const header = document.createElement('header')

function draw(): void {
  document.documentElement.style.colorScheme = currentPage().settings.scheme
  patchChildren(sidebar, menu())
  patchChildren(header, heading())
}

draw()
onPageChange(draw)
if (!currentPage().isAlone) document.querySelector('#root')!.before(sidebar, header)
sidebar.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest' })
