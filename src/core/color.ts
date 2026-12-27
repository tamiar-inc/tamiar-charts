/** Colors of a spec, which can be checked without a browser. */
export const colorPattern = /^#([\da-fA-F]{3}|[\da-fA-F]{6})$/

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
    return { color: typeof color === 'string' ? color : own, slot }
  })
}
