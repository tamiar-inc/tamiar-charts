/**
 * Moves the centers of things apart, as little as needed, within [low, high]. Without enough
 * room they keep their distance and leave the end.
 */
export function spread(
  centers: number[],
  sizes: number | number[],
  low: number,
  high: number,
  /** Keeps the order in which they are given, wherever their centers are. */
  inOrder = false,
): number[] {
  const sizeOf = (index: number) => (typeof sizes === 'number' ? sizes : sizes[index]!)
  const order = centers.map((_, index) => index)
  if (!inOrder) order.sort((a, b) => centers[a]! - centers[b]!)
  // Less the sizes before it, a place only has to be no lower than the one before it.
  const before: number[] = []
  const groups: { mean: number; count: number }[] = []
  let total = 0
  for (const index of order) {
    before[index] = total
    let group = { mean: centers[index]! - sizeOf(index) / 2 - total, count: 1 }
    total += sizeOf(index)
    while (groups.length > 0 && groups.at(-1)!.mean > group.mean) {
      const other = groups.pop()!
      const count = other.count + group.count
      group = { mean: (other.mean * other.count + group.mean * group.count) / count, count }
    }
    groups.push(group)
  }
  const placed: number[] = []
  let rank = 0
  for (const { mean, count } of groups) {
    const start = Math.max(low, Math.min(mean, high - total))
    for (const last = rank + count; rank < last; rank++) {
      const index = order[rank]!
      placed[index] = start + before[index]! + sizeOf(index) / 2
    }
  }
  return placed
}
