import type { Formatter } from './format.ts'
import type { Rect } from './layout.ts'
import type { Measure } from './measure.ts'
import type { Reference } from './read.ts'
import { spread } from './spread.ts'
import type { XValue } from './x.ts'

/*
 * No text lies on a mark or a line: names of lines stand outside the plot, or in a note under the
 * chart, and values on marks move past the lines.
 */

export const LINE_HEIGHT = 16
export const LABEL_GAP = 8

/** A name may take this share of the width from the plot. */
const MAX_SHARE = 0.3

export type ReferenceMark = {
  /** The line runs up and down instead of across. */
  upright: boolean
  at: number
  /** Parts of the line left out for a text. */
  breaks: [start: number, end: number][]
  label: string
  /** Where the label starts; null when there is no room and the note has to say it. */
  text: { x: number; y: number } | null
  note: string
}

export type ReferenceNames = {
  references: Reference[]
  horizontal: boolean
  format: Formatter
  formatX: (value: XValue) => string
}

type NamedReference = Omit<ReferenceMark, 'at' | 'text' | 'breaks'> & { reference: Reference }

const nameReferences = ({
  references,
  horizontal,
  format,
  formatX,
}: ReferenceNames): NamedReference[] =>
  references.map((reference) => {
    const { label, value, x } = reference
    if (x !== undefined) {
      return { reference, upright: !horizontal, label, note: `${label} ${formatX(x)}` }
    }
    const named = `${label} ${format.short(value!)}`
    return { reference, upright: horizontal, label: named, note: named }
  })

/** The space that names take above and to the right of the plot. */
export function referenceRoom(
  names: ReferenceNames,
  width: number,
  measure: Measure,
): { top: number; right: number } {
  const named = nameReferences(names)
  const sizes = named.flatMap(({ upright, label }) => (upright ? [] : [measure(label)]))
  const right = Math.max(0, ...sizes.filter((size) => size <= width * MAX_SHARE))
  return {
    top: named.some(({ upright }) => upright) ? LINE_HEIGHT : 0,
    right: right && right + LABEL_GAP,
  }
}

/** Names lines across the plot at their end, and lines up and down over it. */
export function layoutReferences(
  names: ReferenceNames,
  {
    plot,
    width,
    place,
    measure,
  }: {
    plot: Rect
    width: number
    /** Pixel of a reference; null when it is not in the plot. */
    place: (reference: Reference) => number | null
    measure: Measure
  },
): ReferenceMark[] {
  const right = plot.x + plot.width
  const taken: { start: number; end: number }[] = []
  /** Slides a name left past the others; null when it would leave its line or the plot. */
  const over = (at: number, size: number): number | null => {
    let end = Math.min(Math.max(at + size / 2, plot.x + size), right)
    for (const other of taken.toSorted((a, b) => b.end - a.end)) {
      if (end > other.start - LABEL_GAP && end - size < other.end + LABEL_GAP) {
        end = other.start - LABEL_GAP
      }
    }
    if (end < at - LABEL_GAP || end - size < plot.x) return null
    taken.push({ start: end - size, end })
    return end - size
  }

  return nameReferences(names).flatMap(({ reference, upright, label, note }): ReferenceMark[] => {
    const at = place(reference)
    if (at === null) return []
    const size = measure(label)
    let text: ReferenceMark['text'] = null
    if (upright) {
      const x = over(at, size)
      if (x !== null) text = { x, y: plot.y - 5 }
    } else if (right + LABEL_GAP + size <= width + 1) {
      text = { x: right + LABEL_GAP, y: at + 4 }
    }
    return [{ upright, at, breaks: [], label, text, note }]
  })
}

/**
 * Moves the names to the right of the plot apart, together with `others` at the same place. A name
 * that would end up beside another line goes to the notes.
 */
export function spreadNames(
  marks: ReferenceMark[],
  others: number[],
  plot: Rect,
): { references: ReferenceMark[]; others: number[] } {
  const beside = marks.filter(({ upright, text }) => !upright && text)
  const centers = [...others, ...beside.map(({ at }) => at)]
  // Sorted only once, as thousands of names can end up in the notes, one by one.
  const order = centers.map((_, index) => index).sort((a, b) => centers[a]! - centers[b]!)
  let places: number[]
  let lost: number | null
  do {
    places = spread(
      order.map((index) => centers[index]!),
      LINE_HEIGHT - 2,
      plot.y - LINE_HEIGHT / 2,
      plot.y + plot.height + LINE_HEIGHT / 2,
      true,
    )
    lost = null
    let farthest = LINE_HEIGHT
    for (const [rank, index] of order.entries()) {
      if (index < others.length) continue
      const moved = Math.abs(places[rank]! - centers[index]!)
      const isFirst = lost !== null && moved === farthest && index < order[lost]!
      if (moved > farthest || isFirst) [farthest, lost] = [moved, rank]
    }
    if (lost !== null) order.splice(lost, 1)
  } while (lost !== null)

  const placed = new Map(order.map((index, rank) => [index, places[rank]!]))
  const names = new Map(beside.map((mark, rank) => [mark, placed.get(others.length + rank)]))
  return {
    others: others.map((_, index) => placed.get(index)!),
    references: marks.map((mark) => {
      if (!names.has(mark)) return mark
      const y = names.get(mark)
      return { ...mark, text: y === undefined ? null : { ...mark.text!, y: y + 4 } }
    }),
  }
}

/** Space between a line and a text. */
const CLEAR = 4

/** Where a value beside its mark starts so that no line runs through it. */
export function pastLines(start: number, size: number, direction: 1 | -1, lines: number[]): number {
  let at = start
  for (const line of lines.toSorted((a, b) => (a - b) * direction)) {
    const distance = (line - at) * direction
    if (distance > -CLEAR && distance < size + CLEAR) at = line + CLEAR * direction
  }
  return at
}

/** Lines that a text cannot move away from leave out its place. */
export const breakLines = (marks: ReferenceMark[], texts: Rect[]): ReferenceMark[] =>
  marks.map((mark) => {
    const breaks = texts.flatMap(({ x, y, width, height }): [number, number][] => {
      const [across, size, along, length] = mark.upright
        ? [x, width, y, height]
        : [y, height, x, width]
      const isHit = mark.at > across - CLEAR && mark.at < across + size + CLEAR
      return isHit ? [[along - CLEAR, along + length + CLEAR]] : []
    })
    return breaks.length > 0 ? { ...mark, breaks } : mark
  })
