/** A way from left to right: curves between its stops, straight over the layers in between. */
export type Route = { x: number[]; y: number[]; width: number }

const curve = (x1: number, y1: number, x2: number, y2: number): string => {
  const middle = (x1 + x2) / 2
  return `C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`
}

/** A route in its whole width. */
export function ribbonPath({ x, y, width }: Route): string {
  const half = width / 2
  const back = x.length - 1
  const there = x.slice(1).map((next, at) => curve(x[at]!, y[at]! - half, next, y[at + 1]! - half))
  const home = x
    .slice(1)
    .map((_, step) => back - step)
    .map((at) => curve(x[at]!, y[at]! + half, x[at - 1]!, y[at - 1]! + half))
  return `M${x[0]} ${y[0]! - half}${there.join('')}L${x[back]} ${y[back]! + half}${home.join('')}Z`
}

/** Where the middle of a route is at an x; null beside it. */
export function routeAt({ x, y }: Route, place: number): number | null {
  const at = x.findIndex((start, index) => place >= start && place <= (x[index + 1] ?? -Infinity))
  if (at < 0) return null
  const share = (place - x[at]!) / (x[at + 1]! - x[at]! || 1)
  // How far along the curve that is; see the control points above.
  let [low, high] = [0, 1]
  for (let round = 0; round < 20; round++) {
    const t = (low + high) / 2
    if (1.5 * t - 1.5 * t ** 2 + t ** 3 < share) low = t
    else high = t
  }
  return y[at]! + (y[at + 1]! - y[at]!) * (3 * low ** 2 - 2 * low ** 3)
}

/** What pointer, keyboard and highlight need to know of a kind of route. */
export type RouteShape<Route> = {
  /** Of the highlight. */
  class: string
  path: (route: Route) => string
  /** Its places across the direction where it starts and ends. */
  ends: (route: Route) => [number, number]
  /** How far a place is from a route; negative inside it. */
  distance: (route: Route, x: number, y: number) => number
  /** Where a tooltip points to. */
  anchor: (route: Route) => { x: number; y: number }
}

export const curves: RouteShape<Route> = {
  class: 'tc-wire',
  path: (route) => ribbonPath({ ...route, width: Math.max(2, route.width) }),
  ends: ({ y }) => [y[0]!, y.at(-1)!],
  distance(route, x, y) {
    const at = routeAt(route, x)
    return at === null ? Infinity : Math.abs(y - at) - route.width / 2
  },
  anchor(route) {
    const x = (route.x[0]! + route.x.at(-1)!) / 2
    return { x, y: routeAt(route, x) ?? route.y[0]! }
  },
}
