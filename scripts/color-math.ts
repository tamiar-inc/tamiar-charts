/** Contrast and distance of hex colors, for presets and the test of them. */
export type Triple = [number, number, number]

/** What the presets are read on. */
export const grounds = { light: '#ffffff', dark: '#18181b' }

export const linear = (hex: string): Triple =>
  [1, 3, 5].map((at) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as Triple

const luminance = ([r, g, b]: Triple) => 0.2126 * r + 0.7152 * g + 0.0722 * b

export const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(linear(a)), luminance(linear(b))].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

/** Björn Ottosson's OKLab, times 100. */
export const oklab = ([r, g, b]: Triple): Triple => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    21.04542553 * l + 79.3617785 * m - 0.40720468 * s,
    197.79984951 * l - 242.8592205 * m + 45.05937099 * s,
    2.59040371 * l + 78.27717662 * m - 80.8675766 * s,
  ]
}

const fromOklab = ([lightness, a, b]: Triple): Triple => {
  const [L, A, B] = [lightness / 100, a / 100, b / 100]
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const toHex = (rgb: Triple): string =>
  `#${rgb
    .map((value) => {
      const clipped = Math.min(1, Math.max(0, value))
      const encoded = clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055
      return Math.round(encoded * 255)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`

/** The same hue at another lightness, 0 to 100, as strong as a screen can show it. */
export function withLightness(hex: string, lightness: number): string {
  const [, a, b] = oklab(linear(hex))
  const at = (share: number) => fromOklab([lightness, a * share, b * share])
  let share = 1
  while (share > 0 && at(share).some((value) => value < -1e-4 || value > 1.0001)) share -= 0.01
  return toHex(at(share))
}

export const distance = (a: Triple, b: Triple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
