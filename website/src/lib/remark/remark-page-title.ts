// Build time only: runs inside fumadocs-mdx.
import { replaceSource } from 'fumadocs-core/mdx-plugins/stringifier'
import type { Parent, Root } from 'mdast'
import type { Transformer } from 'unified'

/** Removes the heading that an included section starts with; the page has a title of its own. */
export function remarkPageTitle(): Transformer<Root, Root> {
  return (tree, file) => {
    // An included file is a root of its own.
    const included = tree.children[0] as Parent | undefined
    if (included?.type !== 'root') return
    const heading = included.children[0]
    if (heading?.type !== 'heading') return
    replaceSource(file, heading, '')
    included.children.shift()
  }
}
