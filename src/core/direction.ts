/** Where a chart leads its reader. */
export const directions = ['right', 'down'] as const
export type Direction = (typeof directions)[number]

/** A place on the screen, given along a direction and across it. */
export const pointIn = (direction: Direction, along: number, across: number) =>
  direction === 'right' ? { x: along, y: across } : { x: across, y: along }
