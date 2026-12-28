import { Window } from 'happy-dom'
import { expect, test } from 'bun:test'
import { stories } from '../demo/stories.ts'
import { Chart, type ChartProps, createChart } from '../src/index.ts'
import { h, toHtml } from '../src/view/element.ts'

const { DOMParser } = new Window()
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

test('leaves out what is not there, and joins texts', () => {
  const element = h('p', null, 'a', 1, null, false, undefined, '', ['b', [h('b', null, 0)]], 'c')
  expect(element.children).toEqual(['a1b', h('b', null, '0'), 'c'])
  expect(toHtml(element)).toBe('<p>a1b<b>0</b>c</p>')
})

test('writes attributes as HTML has them', () => {
  const props = {
    key: 'k',
    ref: () => {},
    foreign: true,
    onclick: () => {},
    class: '',
    hidden: true,
    inert: false,
    title: undefined,
    'aria-pressed': false,
    'aria-hidden': true,
    tabindex: 0,
    style: { 'min-height': 12.5, color: 'red', width: undefined },
  }
  expect(toHtml(h('i', props))).toBe(
    '<i class="" hidden="" aria-pressed="false" aria-hidden="true" tabindex="0" style="min-height:12.5px;color:red"></i>',
  )
  expect(toHtml(h('i', { style: { width: undefined } }))).toBe('<i></i>')
})

test('data can neither open a tag nor leave its attribute', () => {
  const attack = `"><script>alert('1')</script>&amp;`
  const html = toHtml(h('p', { title: attack, style: { color: attack } }, attack))
  expect(html).not.toMatch(/<script|"">/)
  const node = parse(html).querySelector('p')!
  expect([node.getAttribute('title'), node.textContent]).toEqual([attack, attack])
  expect(node.children).toHaveLength(0)
})

const attacks = [
  `<script>alert(1)</script>`,
  `</noscript></table><img src=x onerror="alert(1)">`,
  `" onmouseover="alert(1)" x="`,
  `' onfocus='alert(1)`,
  `javascript:alert(1)`,
  `]]><svg/onload=alert(1)>`,
]

/** The same spec with a text in place of each of its own texts that a reader sees. */
function spoil(value: unknown, attack: string, key = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => spoil(item, attack, key))
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, spoil(item, attack, name)]),
    )
  }
  const isShown = ['title', 'description', 'footnote', 'label', 'xLabel', 'yLabel'].includes(key)
  return isShown && typeof value === 'string' ? `${value} ${attack}` : value
}

test('no text of a spec becomes markup on a server, in any type', () => {
  for (const [first] of Object.values(stories)) {
    // Codes of countries are no texts.
    const isMap = first!.chart.type === 'map'
    for (const attack of attacks) {
      const spec = isMap ? first!.chart : spoil(first!.chart, attack)
      const props = { ...(spec as ChartProps), title: attack, footnote: attack, className: attack }
      const page = parse(createChart(Chart, props).prerender())
      expect(page.querySelector('.tc-title')!.textContent).toBe(attack)
      expect(page.querySelectorAll('script, img, a, iframe, [href], [src]')).toHaveLength(0)
      // What stands in a noscript is markup too, for a page without scripts.
      const table = page.querySelector('noscript')
      const inner = table ? parse(table.innerHTML || table.textContent) : page
      expect(inner.querySelectorAll('script, img, a, iframe, [href], [src]')).toHaveLength(0)
      for (const { attributes } of [
        ...page.querySelectorAll('*'),
        ...inner.querySelectorAll('*'),
      ]) {
        for (const { name } of attributes) expect(name).toMatch(/^(?!on)[a-z][a-z-]*$/i)
      }
    }
  }
})

test('a color of a spec cannot bring more styles', () => {
  const series = [{ name: 'a', values: [1] }]
  for (const color of ['red;background:url(//x)', 'var(--a);left:0', '#fff"onload="']) {
    const props = { type: 'line', x: ['x'], series, colors: { a: color } } as ChartProps
    const html = createChart(Chart, props).prerender()
    expect(html).toContain('role="alert"')
    expect(html).not.toMatch(/style="[^"]*(url|left)/)
  }
})
