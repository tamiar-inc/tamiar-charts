/** Colors that can be checked without a browser: hex, or a variable of the host. */
export const colorPattern = /^(#([\da-fA-F]{3}|[\da-fA-F]{6})|var\(--[\w-]+\))$/

/** A variable the host does not define falls back to the text color instead of nothing. */
export const drawnColor = (color: string): string =>
  color.startsWith('var(') ? `${color.slice(0, -1)}, currentColor)` : color

const PALETTE_SIZE = 8

export type Paletted = {
  color: string
  /** Place in the palette and marker order. */
  slot: number
}

/** A palette place per name: pinned ones as asked, the others the free ones in order. */
export function assignColors(
  names: readonly string[],
  colors: Readonly<Record<string, string | number>>,
): Paletted[] {
  const pinned = new Set(names.map((name) => colors[name]))
  let next = 0
  return names.map((name) => {
    const color = colors[name]
    let slot = color
    if (typeof slot !== 'number') {
      do next++
      while (pinned.has(next))
      slot = next
    }
    const own = `var(--tc-c${slot <= PALETTE_SIZE ? slot : '-other'})`
    return { color: typeof color === 'string' ? drawnColor(color) : own, slot }
  })
}
