// @vitest-environment happy-dom
import { beforeEach, expect, test, vi } from 'bun:test'
import { h, toHtml } from '../src/view/element.ts'
import { patchChildren } from '../src/view/patch.ts'
import { markup } from './markup.ts'

let root: HTMLElement
beforeEach(() => {
  document.body.replaceChildren()
  root = document.body.appendChild(document.createElement('div'))
})
const find = (selector: string) => root.querySelector<HTMLElement>(selector)!

test('a page has the same markup as a server, whatever was there before', () => {
  const lists = [
    [h('p', { class: 'a', title: 't' }, 'one'), h('svg', { viewBox: '0 0 1 1' }, h('path'))],
    ['text', h('p', { title: 'u', hidden: true }, h('b', null, 'two'), 'three')],
    [h('svg', null, h('rect', { x: 1 }), h('text', null, 'x')), h('p', { class: 'c' })],
    [h('p', { style: { color: 'red', 'min-height': 4 } }), h('p', { style: { color: 'blue' } })],
    [],
    [h('p', { style: { 'min-height': 5 } }, 'four')],
  ]
  for (const from of lists) {
    for (const to of lists) {
      patchChildren(root, from)
      patchChildren(root, to)
      const expected = document.createElement('div')
      expected.innerHTML = to.map(toHtml).join('')
      expect(markup(root)).toBe(markup(expected))
    }
  }
  patchChildren(root, lists[0]!)
  expect(find('path').namespaceURI).toBe('http://www.w3.org/2000/svg')
})

test('focus, selection, scrolling and what others set survive', () => {
  const view = (label: string, before: boolean) => [
    before && h('i', { key: 'before' }),
    h(
      'div',
      { class: label, style: { width: 5 } },
      h('button', { title: label }, label),
      h('p', null, 'the same'),
    ),
  ]
  const draw = (label: string, before: boolean) =>
    patchChildren(root, h('div', null, view(label, before)).children)
  draw('a', false)
  const [box, button, text] = [find('div'), find('button'), find('p').firstChild!]
  button.focus()
  box.scrollTop = 7
  box.style.left = '3px'
  getSelection()!.setBaseAndExtent(text, 1, text, 4)
  draw('b', true)
  draw('c', false)
  expect(document.activeElement).toBe(button)
  expect(find('button')).toBe(button)
  expect(button.title).toBe('c')
  expect(find('p').firstChild).toBe(text)
  expect(getSelection()!.toString()).toBe('he ')
  expect([box.scrollTop, box.style.left, box.style.width]).toEqual([7, '3px', '5px'])
})

test('a ref that moves to another node hears of what goes first', () => {
  const heard: (string | null)[] = []
  const ref = (node: HTMLElement | null) => heard.push(node && node.nodeName)
  patchChildren(root, [h('div', null, h('p', { ref }))])
  patchChildren(root, [h('div', null, h('p', { ref }))])
  patchChildren(root, [h('section', null, h('b', { ref }))])
  patchChildren(root, [])
  expect(heard).toEqual(['P', null, 'B', null])
})

test('the last listener hears, once', () => {
  const [first, last] = [vi.fn(), vi.fn()]
  const click = () => find('button').click()
  patchChildren(root, [h('button', { onclick: first })])
  patchChildren(root, [h('button', { onclick: last })])
  click()
  patchChildren(root, [h('button')])
  click()
  patchChildren(root, [h('button', { onclick: last })])
  click()
  expect([first.mock.calls.length, last.mock.calls.length]).toEqual([0, 2])
})

test('what somebody else fills is left alone', () => {
  const place = () => [h('span', { foreign: true, class: 'place' })]
  patchChildren(root, place())
  find('.place').append('theirs')
  patchChildren(root, place())
  expect(root.textContent).toBe('theirs')
})

test('nodes of a server are kept and put right', () => {
  root.innerHTML =
    '<!-- note --><p id="old" title="t" style="color:red;left:1px">text</p><b>gone</b>'
  const node = find('p')
  const ref = vi.fn()
  patchChildren(root, [h('p', { id: 'new', ref, style: { color: 'blue' } }, 'other')])
  expect(root.childNodes).toHaveLength(1)
  expect(find('p')).toBe(node)
  expect(ref).toHaveBeenCalledWith(node)
  expect([node.id, node.title, node.style.color, node.style.left, node.textContent]).toEqual([
    'new',
    '',
    'blue',
    '',
    'other',
  ])
})

test('a long table takes no longer per row', () => {
  const count = 2000
  const rows = (label: string) =>
    h(
      'tbody',
      null,
      Array.from({ length: count }, (_, index) => h('tr', null, h('td', null, label, index))),
    )
  patchChildren(root, [rows('a')])
  const compared = vi.spyOn(Element.prototype, 'nodeName', 'get')
  patchChildren(root, [rows('b')])
  expect(root.textContent).toMatch(new RegExp(`b${count - 1}$`))
  expect(compared.mock.calls.length).toBeLessThan(10 * count)
  vi.restoreAllMocks()
})
