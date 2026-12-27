// Build time only: runs inside fumadocs-mdx.
import { embedSource, replaceSource } from 'fumadocs-core/mdx-plugins/stringifier'
import type { Code, Root } from 'mdast'
import type { MdxJsxFlowElement } from 'mdast-util-mdx-jsx'
import { remark } from 'remark'
import remarkGfm from 'remark-gfm'
import type { Transformer } from 'unified'
import type { VFile } from 'vfile'
import {
  type ChartSpec,
  type ChartType,
  specSchemas,
  validate,
} from '../../../../src/schema/index.ts'
import { componentName, toJsx } from '../to-jsx.ts'
import { propsTable } from '../props-table.ts'
import { toSvelte } from '../to-svelte.ts'
import { toVue } from '../to-vue.ts'

const markdown = remark().use(remarkGfm)

/**
 * - A `json chart` code block becomes an `<Example>`: the chart, and its code for every framework and
 *   as JSON. The Markdown output has the JSON, and for the first one of a page the code for React and
 *   Vue too; in the others the tag is that of React.
 * - `<Props type="line" />` becomes the table of the props of a type, from its schema. The page
 *   gets the description of the type.
 * - Other components only show what the text around them says, so the Markdown output is without them.
 */
export function remarkCharts(): Transformer<Root, Root> {
  return async (tree, file) => {
    const children: Root['children'] = []
    let isFirst = true
    for (const node of tree.children) {
      if (node.type === 'code' && node.meta === 'chart') {
        children.push(await toExample(node, file, isFirst))
        isFirst = false
      } else if (node.type === 'mdxJsxFlowElement' && node.name === 'Props') {
        children.push(...toProps(node, file))
      } else {
        if (node.type === 'mdxJsxFlowElement') replaceSource(file, node, '')
        children.push(node)
      }
    }
    tree.children = children
  }
}

async function toExample(node: Code, file: VFile, isFirst: boolean): Promise<MdxJsxFlowElement> {
  const spec = readSpec(node, file)
  const json: Code = { type: 'code', lang: 'json', value: node.value }
  const react: Code = { type: 'code', lang: 'tsx', value: await toJsx(spec, 'react') }
  const vue: Code = { type: 'code', lang: 'vue', value: await toVue(spec) }
  const svelte: Code = { type: 'code', lang: 'svelte', value: await toSvelte(spec) }
  const solid: Code = { type: 'code', lang: 'tsx', value: await toJsx(spec, 'solid') }
  const written = (isFirst ? [json, react, vue] : [json]).map(
    ({ lang, value }) => `\`\`\`${lang}\n${value}\n\`\`\``,
  )
  if (isFirst)
    written.push(
      'In Svelte and Solid the tag is that of React, from `@tamiar/charts/svelte` or `/solid`.',
    )
  replaceSource(file, node, written.join('\n\n'))
  return {
    type: 'mdxJsxFlowElement',
    name: 'Example',
    attributes: [{ type: 'mdxJsxAttribute', name: 'spec', value: node.value }],
    // In the order of lib/code-choice.ts.
    children: [react, vue, svelte, solid, json],
  }
}

function readSpec(node: Code, file: VFile): ChartSpec {
  const result = validate(JSON.parse(node.value))
  if (result.ok) return result.spec
  return file.fail(result.errors.map(({ message, fix }) => `${message}. ${fix}`).join('\n'), node)
}

function toProps(node: MdxJsxFlowElement, file: VFile): Root['children'] {
  const type = node.attributes.find((item) => 'name' in item && item.name === 'type')?.value
  if (typeof type !== 'string' || !(type in specSchemas))
    return file.fail(`no type "${type}"`, node)
  const frontmatter = file.data.frontmatter as { description?: string }
  frontmatter.description ??= `${specSchemas[type as ChartType].description}.`

  const source = [
    `The component is \`${componentName(type)}\`; in a spec, \`type\` is \`"${type}"\`. Props with \`?\` can be left out. [Options](/docs/options) has those that are only for code, and [Theme and language](/docs/theming) explains \`theme\` and \`mode\`.`,
    propsTable(type as ChartType),
  ].join('\n\n')
  const { children } = markdown.parse(source)
  embedSource(file, node, source, children)
  return children
}
