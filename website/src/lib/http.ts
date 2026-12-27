/** The Worker sets the same types for deployed files. */
export const markdownType = 'text/markdown; charset=utf-8'
export const plainTextType = 'text/plain; charset=utf-8'

export function textResponse(body: string, type = plainTextType, status = 200): Response {
  return new Response(body, { status, headers: { 'Content-Type': type } })
}

export function markdownResponse(body: string): Response {
  return textResponse(body, markdownType)
}
