import { expect, test } from 'bun:test'
import { createStringifier } from 'fumadocs-core/mdx-plugins/stringifier'
import type { Root } from 'mdast'
import { remark } from 'remark'
import { VFile } from 'vfile'
import { remarkCharts } from './remark-charts.ts'

async function run(spec: object) {
  const file = new VFile(`\`\`\`json chart\n${JSON.stringify(spec)}\n\`\`\`\n`)
  const tree = (await remark().use(remarkCharts).run(remark().parse(file), file)) as Root
  return { tree, markdown: createStringifier(file).stringify(tree) }
}

const spec = {
  type: 'retention-curve',
  title: 'Say "hi"',
  x: [0, 1],
  series: [{ name: 'iOS', size: 4, values: [4, 2] }],
}

test('a chart is an example with code for React and as JSON', async () => {
  const { tree, markdown } = await run(spec)
  expect(tree.children[0]).toMatchObject({
    name: 'Example',
    children: [
      {
        lang: 'tsx',
        value: `import { RetentionCurveChart } from '@tamiar/charts/react'

<RetentionCurveChart
  title={'Say "hi"'}
  x={[0, 1]}
  series={[{ name: 'iOS', size: 4, values: [4, 2] }]}
/>`,
      },
      { lang: 'json', value: JSON.stringify(spec) },
    ],
  })
  expect(markdown.trim()).toBe(`\`\`\`json\n${JSON.stringify(spec)}\n\`\`\``)
})

test('a wrong spec fails with what to do', () => {
  const wrong = { ...spec, series: [{ name: 'iOS', size: 4, values: ['4', 2] }] }
  expect(run(wrong)).rejects.toThrow('Write the number without quotes')
})
