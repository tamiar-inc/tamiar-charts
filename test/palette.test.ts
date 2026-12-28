import { expect, test } from 'bun:test'
import { createFormatter } from '../src/core/format.ts'
import { createShades } from '../src/core/shades.ts'
import * as presets from '../src/themes/index.ts'

type Rgb = [number, number, number]

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((at) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as Rgb

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b

const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(linear(a)), luminance(linear(b))].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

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

const see = (rgb: Rgb, matrix: number[]): Rgb =>
  [0, 3, 6].map((row) =>
    Math.min(
      1,
      Math.max(
        0,
        rgb.reduce((sum, value, at) => sum + value * matrix[row + at]!, 0),
      ),
    ),
  ) as Rgb

/** Björn Ottosson's OKLab, times 100. */
const oklab = ([r, g, b]: Rgb): Rgb => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    21.04542553 * l + 79.3617785 * m - 0.40720468 * s,
    197.79984951 * l - 242.8592205 * m + 45.05937099 * s,
    2.59040371 * l + 78.27717662 * m - 80.8675766 * s,
  ]
}

const grounds = { light: '#ffffff', dark: '#18181b' }
const cases = Object.entries(presets).flatMap(([name, preset]) =>
  (['light', 'dark'] as const).map((mode) => ({
    name,
    mode,
    palette: Object.entries(preset).flatMap(([token, color]) =>
      token === 'colorOther' ? [] : color[mode],
    ),
    gray: preset.colorOther[mode],
  })),
)

const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

test.each(cases)(
  '$name has 8 colors that can be told apart in $mode',
  ({ palette, gray, mode }) => {
    expect(palette).toHaveLength(8)
    for (const color of [...palette, gray]) {
      expect(contrast(color, grounds[mode]), color).toBeGreaterThanOrEqual(3)
    }
    for (const [vision, matrix] of Object.entries(visions)) {
      const seen = palette.map((color) => oklab(see(linear(color), matrix)))
      seen.forEach((a, index) => {
        for (const [offset, b] of seen.slice(index + 1).entries()) {
          const names = `${vision}: ${palette[index]} and ${palette[index + 1 + offset]}`
          expect(distance(a, b), names).toBeGreaterThan(11)
        }
      })
    }
  },
)

/** A color as it looks on a ground. */
const blend = (color: string, ground: string, opacity: number) =>
  `#${[1, 3, 5]
    .map((at) => {
      const [over, under] = [color, ground].map((hex) => Number.parseInt(hex.slice(at, at + 2), 16))
      const value = Math.round(over! * opacity + under! * (1 - opacity))
      return value.toString(16).padStart(2, '0')
    })
    .join('')}`

test.each(cases)('$name has shades of gain and loss that differ in $mode', ({ palette, mode }) => {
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
})
