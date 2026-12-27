import { expect, test } from 'bun:test'
import { specSchemas } from '@tamiar/charts/schema'
import { checkSidebar, sidebarSlugs } from './sidebar'

test('every chart type has a page', () => {
  const pages = sidebarSlugs.filter((slug) => slug.startsWith('charts/'))
  expect(pages.toSorted()).toEqual(
    Object.keys(specSchemas)
      .map((type) => `charts/${type}`)
      .toSorted(),
  )
})

test('a page without a place and a place without a page are errors', () => {
  const [first, ...others] = sidebarSlugs
  expect(() => checkSidebar(sidebarSlugs)).not.toThrow()
  expect(() => checkSidebar(others)).toThrow(`"${first}" has no file`)
  expect(() => checkSidebar([...sidebarSlugs, 'new'])).toThrow('has "new"')
})
