import { expect, test } from 'bun:test'
import { createStringifier } from 'fumadocs-core/mdx-plugins/stringifier'
import type { Root } from 'mdast'
import { remark } from 'remark'
import { VFile } from 'vfile'
import { remarkCharts } from './remark-charts.ts'

async function run(...specs: object[]) {
  const file = new VFile(
    specs.map((spec) => `\`\`\`json chart\n${JSON.stringify(spec)}\n\`\`\`\n`).join('\n'),
  )
  const tree = (await remark().use(remarkCharts).run(remark().parse(file), file)) as Root
  return { tree, markdown: createStringifier(file).stringify(tree) }
}

const spec = {
  type: 'retention-curve',
  title: 'Say "hi"',
  x: [0, 1],
  series: [{ name: 'iOS', size: 4, values: [4, 2] }],
}

const jsx = `import { RetentionCurveChart } from '@tamiar/charts/react'

<RetentionCurveChart
  title={'Say "hi"'}
  x={[0, 1]}
  series={[{ name: 'iOS', size: 4, values: [4, 2] }]}
/>`

const vue = `<script setup>
import { RetentionCurveChart } from '@tamiar/charts/vue'
</script>

<template>
  <RetentionCurveChart
    title='Say "hi"'
    :x="[0, 1]"
    :series="[{ name: 'iOS', size: 4, values: [4, 2] }]"
  />
</template>`

const svelte = `<script>
  import { RetentionCurveChart } from '@tamiar/charts/svelte'
</script>

<RetentionCurveChart
  title={'Say "hi"'}
  x={[0, 1]}
  series={[{ name: 'iOS', size: 4, values: [4, 2] }]}
/>`

test('a chart is an example with code for every framework and as JSON', async () => {
  const { tree, markdown } = await run(spec, spec)
  expect(tree.children[0]).toMatchObject({
    name: 'Example',
    children: [
      { lang: 'tsx', value: jsx },
      { lang: 'vue', value: vue },
      { lang: 'svelte', value: svelte },
      { lang: 'tsx', value: jsx.replace('/react', '/solid') },
      { lang: 'json', value: JSON.stringify(spec) },
    ],
  })
  const json = `\`\`\`json\n${JSON.stringify(spec)}\n\`\`\``
  // Once is enough to see how.
  expect(markdown.trim()).toBe(
    [
      json,
      `\`\`\`tsx\n${jsx}\n\`\`\``,
      `\`\`\`vue\n${vue}\n\`\`\``,
      'In Svelte and Solid the tag is that of React, from `@tamiar/charts/svelte` or `/solid`.',
      json,
    ].join('\n\n'),
  )
})

test('a wrong spec fails with what to do', () => {
  const wrong = { ...spec, series: [{ name: 'iOS', size: 4, values: ['4', 2] }] }
  expect(run(wrong)).rejects.toThrow('Write the number without quotes')
})
