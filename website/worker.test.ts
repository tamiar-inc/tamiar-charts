import { describe, expect, test } from 'bun:test'
import worker from './worker'

const markdownType = 'text/markdown; charset=utf-8'
const browserAccept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'

const files: Record<string, { body: string; type: string; vary?: string }> = {
  '/': { body: '<html>', type: 'text/html' },
  '/docs/charts/line': { body: '<html>', type: 'text/html', vary: 'Accept-Encoding' },
  '/docs/charts/line.md': { body: '# Line', type: 'application/octet-stream' },
  '/docs/index.md': { body: '# Docs', type: 'application/octet-stream' },
  '/docs/without-markdown': { body: '<html>', type: 'text/html' },
  '/llms.txt': { body: '# Tamiar Charts', type: 'application/octet-stream' },
}

const env = {
  ASSETS: {
    async fetch(input: Request | URL | string) {
      const file = files[new URL(input instanceof Request ? input.url : input).pathname]
      if (!file) return new Response('not found', { status: 404 })
      const { body, type, vary } = file
      return new Response(body, { headers: { 'Content-Type': type, ...(vary && { Vary: vary }) } })
    },
  },
}

const get = (path: string, accept = browserAccept) =>
  worker.fetch(new Request(`https://example.com${path}`, { headers: { Accept: accept } }), env)

describe('worker', () => {
  test('sets the content type of .md and llms files', async () => {
    const markdown = await get('/docs/charts/line.md')
    expect(markdown.headers.get('Content-Type')).toBe(markdownType)
    const text = await get('/llms.txt')
    expect(text.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
  })

  test('passes missing files through', async () => {
    expect((await get('/docs/missing.md')).status).toBe(404)
  })

  test('serves Markdown when it is preferred', async () => {
    const page = await get('/docs/charts/line', 'text/markdown')
    expect(await page.text()).toBe('# Line')
    expect(page.headers.get('Content-Type')).toBe(markdownType)
    expect(page.headers.get('Vary')).toBe('Accept')
    expect(await (await get('/docs/', 'text/markdown')).text()).toBe('# Docs')
  })

  test('serves HTML to browsers, with a link to the Markdown', async () => {
    const page = await get('/docs/charts/line')
    expect(await page.text()).toBe('<html>')
    // Appended, so that what is there stays.
    expect(page.headers.get('Vary')).toBe('Accept-Encoding, Accept')
    expect(page.headers.get('Link')).toBe(
      '</docs/charts/line.md>; rel="alternate"; type="text/markdown"',
    )
  })

  test('falls back to HTML', async () => {
    const page = await get('/docs/without-markdown', 'text/markdown')
    expect(await page.text()).toBe('<html>')
  })

  test('leaves pages without Markdown as they are', async () => {
    expect((await get('/')).headers.get('Link')).toBeNull()
  })
})
