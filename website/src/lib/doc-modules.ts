// Compiled docs for the `/docs/$` route; its loader runs here in prerendering and on client navigation.
import browserCollections from 'collections/browser'
import { use } from 'react'
import docChunks from 'virtual:doc-chunks'

type DocModule = Awaited<ReturnType<(typeof browserCollections.docs.raw)[string]>>

const importers = new Map(
  Object.entries(browserCollections.docs.raw).map(([key, load]) => [
    key.replace(/^\.\//, ''),
    load,
  ]),
)
const loaded = new Map<string, DocModule>()
const pending = new Map<string, Promise<DocModule>>()

/** The file of `slug` relative to content/docs/, or `undefined` when there is none. */
export function docPath(slug: string): string | undefined {
  const path = `${slug}.mdx`
  return importers.has(path) ? path : undefined
}

export function loadDocModule(path: string): Promise<DocModule> {
  let promise = pending.get(path)
  if (!promise) {
    promise = importers.get(path)!().then((doc) => {
      loaded.set(path, doc)
      return doc
    })
    pending.set(path, promise)
  }
  return promise
}

/** The compiled doc; suspends while hydration still loads it. */
export function useDocModule(path: string): DocModule {
  return loaded.get(path) ?? use(loadDocModule(path))
}

/** The client chunk of `path`, set only in prerendering. */
export function docChunk(path: string): string | undefined {
  return docChunks[path]
}
