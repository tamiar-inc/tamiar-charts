import { expect, test } from 'bun:test'
import { isSame } from '../src/core/is-same.ts'

test('specs are the same when they say the same', () => {
  const spec = { x: ['a', 'b'], series: [{ name: 's', values: [1, null] }], colors: { s: 1 } }
  expect(isSame(spec, structuredClone(spec))).toBe(true)
  expect(isSame(spec, { ...spec, series: [{ name: 's', values: [1, 0] }] })).toBe(false)
  expect(isSame(spec, { ...spec, x: ['a'] })).toBe(false)
  expect(isSame([], {})).toBe(false)
})

test('an unset key is not another key', () => {
  expect(isSame({ title: undefined }, { cumulative: true })).toBe(false)
  expect(isSame({ cumulative: true }, { title: undefined })).toBe(false)
  expect(isSame({ colors: { a: undefined } }, { colors: { b: 1 } })).toBe(false)
})
