import type { MDXComponents } from 'mdx/types'

import { TableBody, TableHeader, TableRow } from '@/components/ui/table'

import { CodeBlock } from './code-block'
import { Anchor, Blockquote, H2, H3, H4, Table, Td, Th } from './elements'
import { Example } from './example'
import { Modes, Presets } from './theming'

// Plain data in a .ts file, so elements.tsx exports only components and keeps Fast Refresh.
export const mdxComponents: MDXComponents = {
  h2: H2,
  h3: H3,
  h4: H4,
  a: Anchor,
  pre: CodeBlock,
  table: Table,
  thead: TableHeader,
  tbody: TableBody,
  tr: TableRow,
  th: Th,
  td: Td,
  blockquote: Blockquote,
  Example,
  Modes,
  Presets,
}
