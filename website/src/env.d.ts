/// <reference types="vite/client" />

declare module 'virtual:doc-chunks' {
  /** Doc path relative to content/docs/ → client chunk URL (`lib/vite-docs.ts`). */
  const chunks: Record<string, string>
  export default chunks
}
