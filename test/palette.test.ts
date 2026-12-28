import { expect, test } from 'bun:test'
import { contrast, distance, grounds, linear, oklab, type Triple } from '../scripts/color-math.ts'
import { createFormatter } from '../src/core/format.ts'
import { createShades } from '../src/core/shades.ts'
import type { Preset } from '../src/core/theme.ts'
import * as presets from '../src/themes/index.ts'

/** Machado, Oliveira and Fernandes 2009, severity 1, for linear RGB. */
const visions: Record<string, number[]> = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
}

const see = (rgb: Triple, matrix: number[]): Triple =>
  [0, 3, 6].map((row) =>
    Math.min(
      1,
      Math.max(
        0,
        rgb.reduce((sum, value, at) => sum + value * matrix[row + at]!, 0),
      ),
    ),
  ) as Triple

const isDefault = ({ name }: { name: string }) => name === 'primer'
const cases = Object.entries<Preset>(presets).flatMap(([name, preset]) =>
  (['light', 'dark'] as const).map((mode) => ({
    name,
    mode,
    palette: Object.entries(preset).flatMap(([token, color]) =>
      token === 'colorOther' ? [] : color[mode],
    ),
    gray: preset.colorOther![mode],
  })),
)

const closest = (colors: string[], look = (color: string) => linear(color)) => {
  const seen = colors.map((color) => oklab(look(color)))
  return Math.min(...seen.flatMap((a, index) => seen.slice(index + 1).map((b) => distance(a, b))))
}

test.each(cases)('$name has colors that can be seen in $mode', ({ palette, gray, mode }) => {
  for (const color of [...palette, gray]) {
    expect(contrast(color, grounds[mode]), color).toBeGreaterThanOrEqual(3)
  }
  expect(closest(palette)).toBeGreaterThanOrEqual(5)
})

test.each(cases.filter(isDefault))('the default has 8 clear colors in $mode', ({ palette }) => {
  expect(palette).toHaveLength(8)
  expect(closest(palette)).toBeGreaterThan(11)
})

/** A color as it looks on a ground. */
const blend = (color: string, ground: string, opacity: number) =>
  `#${[1, 3, 5]
    .map((at) => {
      const [over, under] = [color, ground].map((hex) => Number.parseInt(hex.slice(at, at + 2), 16))
      const value = Math.round(over! * opacity + under! * (1 - opacity))
      return value.toString(16).padStart(2, '0')
    })
    .join('')}`

test.each(cases.filter(isDefault))(
  'the default has shades of gain and loss that differ in $mode',
  ({ palette, mode }) => {
    const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const shades = createShades([-10, 10], createFormatter('number', 'en-US'))
    const shade = (value: number) =>
      linear(blend(palette[value < 0 ? 1 : 0]!, grounds[mode], shades.of(value).opacity!))
    for (const [vision, matrix] of Object.entries(visions)) {
      const look = (value: number) => oklab(see(shade(value), matrix))
      for (const gain of steps) {
        for (const loss of steps) {
          const names = `${vision}: ${gain} and -${loss}`
          expect(distance(look(gain), look(-loss)), names).toBeGreaterThan(5)
        }
      }
    }
  },
)
