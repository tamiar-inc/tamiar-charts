/** Colors that can be checked without a browser: hex, or a variable of the host. */
export const colorPattern = /^(#([\da-fA-F]{3}|[\da-fA-F]{6})|var\(--[\w-]+\))$/

/** A variable the host does not define falls back to the text color instead of nothing. */
export const drawnColor = (color: string): string =>
  color.startsWith('var(') ? `${color.slice(0, -1)}, currentColor)` : color
