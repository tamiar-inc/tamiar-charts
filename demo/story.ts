import type { ChartProps, ChartSpec } from '../src/index.ts'

export type Story = {
  name: string
  chart: ChartProps
  width?: number
  /** Shows only this share of the spec's JSON, as while a model writes it. */
  streamed?: number
}

export const DAY = 86_400_000
export const START = Date.UTC(2026, 0, 1)

export const days = (count: number, start = START): string[] =>
  Array.from({ length: count }, (_, index) =>
    new Date(start + index * DAY).toISOString().slice(0, 10),
  )

export const months = (count: number, year = 2025): string[] =>
  Array.from(
    { length: count },
    (_, index) => `${year + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`,
  )

/** Repeatable, slightly uneven values. */
export const wave = (count: number, base: number, swing: number, trend = 0, seed = 1): number[] =>
  Array.from({ length: count }, (_, index) =>
    Math.round(
      base +
        trend * index +
        swing * (Math.sin((index + seed * 2.1) * 0.9) * 0.6 + Math.sin(index * seed * 2.7) * 0.4),
    ),
  )

/** The states every type has to look right in; `data` names the props that hold its data. */
export function states(chart: ChartSpec, data: string[], invalid: object): Story[] {
  const props = Object.entries(chart)
  const without = Object.fromEntries(props.filter(([key]) => !data.includes(key)))
  const none = Object.fromEntries(data.map((key) => [key, []]))
  return [
    { name: 'empty', chart: { ...without, ...none } as ChartProps },
    { name: 'loading', chart: { ...without, loading: true } as ChartProps },
    { name: 'error', chart: { ...chart, error: 'The request timed out after 30 seconds.' } },
    { name: 'invalid', chart: { ...chart, ...invalid } as ChartProps },
    { name: 'streaming, early', chart, streamed: 0.5 },
    { name: 'streaming, late', chart, streamed: 0.85 },
    { name: 'narrow', chart, width: 280 },
  ]
}

/** A repeatable sequence of numbers from 0 to 1. */
export function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16_807) % 2_147_483_647
    return state / 2_147_483_647
  }
}

/** About normal, from 0 to 1. */
export const bell = (next: () => number): number => (next() + next() + next() + next()) / 4
