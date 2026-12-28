import { primer } from '../themes/presets.ts'
import type { Style } from '../view/element.ts'

export type HexColor = `#${string}`

/** One color for light and dark, or one for each. */
export type ThemeColor = HexColor | { light: HexColor; dark: HexColor }

type PaletteToken =
  | 'color1'
  | 'color2'
  | 'color3'
  | 'color4'
  | 'color5'
  | 'color6'
  | 'color7'
  | 'color8'
  | 'colorOther'

type ThemeToken =
  | 'background'
  | 'foreground'
  | 'muted'
  | 'border'
  | 'surface'
  | 'good'
  | 'warning'
  | 'bad'
  | PaletteToken

export type Theme = Readonly<Partial<Record<ThemeToken, ThemeColor>>>

/** The colors of the series, for light and dark. A short palette leaves the last ones to the default. */
export type Preset = Readonly<Partial<Record<PaletteToken, { light: HexColor; dark: HexColor }>>>

/** `system` follows the operating system; without a mode, charts follow the page. */
export type ThemeMode = 'light' | 'dark' | 'system'

const schemes: Record<ThemeMode, string> = { light: 'light', dark: 'dark', system: 'light dark' }

/** Not an interface for hosts. What a theme does not set has its default in styles.css. */
const variables: Record<ThemeToken, string[]> = {
  background: ['--tc-bg', '--tc-ground'],
  foreground: ['--tc-fg', '--tc-ink', '--tc-mark'],
  muted: ['--tc-dim'],
  border: ['--tc-rule'],
  surface: ['--tc-surface'],
  good: ['--tc-good'],
  warning: ['--tc-warning'],
  bad: ['--tc-bad'],
  color1: ['--tc-c1'],
  color2: ['--tc-c2'],
  color3: ['--tc-c3'],
  color4: ['--tc-c4'],
  color5: ['--tc-c5'],
  color6: ['--tc-c6'],
  color7: ['--tc-c7'],
  color8: ['--tc-c8'],
  colorOther: ['--tc-c-other'],
}

const defaults: Theme = {
  ...primer,
  good: { light: '#1a7f4b', dark: '#4cc38a' },
  warning: { light: '#9a6200', dark: '#f0b429' },
  bad: { light: '#c62a2f', dark: '#ff8a80' },
}

const hexPattern = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i

/** Null for what is no color, so that nothing else gets into the HTML of a server. */
function toCss(color: ThemeColor | undefined): string | null {
  if (typeof color === 'string') return hexPattern.test(color) ? color : null
  if (!color || !hexPattern.test(color.light) || !hexPattern.test(color.dark)) return null
  return `light-dark(${color.light}, ${color.dark})`
}

/** Token by token, the last theme that sets it wins. */
export const mergeThemes = (...themes: (Theme | undefined)[]): Theme =>
  Object.fromEntries(
    themes.flatMap((theme) => Object.entries(theme ?? {}).filter(([, color]) => toCss(color))),
  )

/** What the element of a chart needs for its theme and mode. */
export function themeStyle(theme: Theme, mode: ThemeMode | undefined): Style {
  const all: Theme = { ...defaults, surface: theme.background, ...theme }
  const colors = Object.entries(variables).flatMap(([token, names]) => {
    const color = toCss(all[token as ThemeToken])
    return color === null ? [] : names.map((name) => [name, color])
  })
  return { 'color-scheme': mode && schemes[mode], ...Object.fromEntries(colors) }
}
