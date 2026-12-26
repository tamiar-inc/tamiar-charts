/**
 * Indexes of the points that make a difference on the screen: of each pixel column the first,
 * the last and the extremes of every edge, and one of each gap. `x` ascends, NaN is a gap.
 */
export function thin(x: number[], ...edges: number[][]): number[] {
  const all = x.map((_, index) => index)
  if (x.length <= x.at(-1)! - x[0]!) return all

  const kept: number[] = []
  const isGap = (index: number) => edges.some((edge) => Number.isNaN(edge[index]))
  const column = (index: number) => Math.floor(x[index]!)
  let start = 0
  while (start < x.length) {
    const gap = isGap(start)
    let end = start
    while (
      end + 1 < x.length &&
      isGap(end + 1) === gap &&
      (gap || column(end + 1) === column(start))
    ) {
      end++
    }
    if (gap) kept.push(start)
    else {
      const extremes = edges.flatMap((edge) => {
        let [low, high] = [start, start]
        for (let index = start; index <= end; index++) {
          if (edge[index]! < edge[low]!) low = index
          if (edge[index]! > edge[high]!) high = index
        }
        return [low, high]
      })
      kept.push(...new Set([start, ...extremes, end].sort((a, b) => a - b)))
    }
    start = end + 1
  }
  return kept
}
