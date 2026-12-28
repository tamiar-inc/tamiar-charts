/**
 * Makes src/themes/presets.ts from the colors of ggsci; see THIRD-PARTY.md. A color stays as it is
 * where it can be seen. Else only its lightness changes, as far as it has to.
 */
import { writeFileSync } from 'node:fs'
import { contrast, distance, grounds, linear, oklab, withLightness } from './color-math.ts'

const VERSION = 'v5.2.0'
const SIZE = 8
const CONTRAST = 3
/** In OKLab, times 100. */
const DISTANCE = 5
const STEP = 0.25

/** Names in ggsci, the name here, and what the colors are from. */
const names: Record<string, [name: string, from: string]> = {
  'primer/mark17': ['primer', 'GitHub Primer. The default.'],
  'npg/nrc': ['npg', 'Nature Reviews Cancer.'],
  'aaas/default': ['aaas', 'Science.'],
  'nejm/default': ['nejm', 'The New England Journal of Medicine.'],
  'lancet/lanonc': ['lancet', 'Lancet Oncology.'],
  'jama/default': ['jama', 'The Journal of the American Medical Association.'],
  'bmj/default': ['bmj', 'BMJ.'],
  'jco/default': ['jco', 'Journal of Clinical Oncology.'],
  'frontiers/default': ['frontiers', 'Frontiers.'],
  'ucscgb/default': ['ucscgb', 'Chromosomes of the UCSC Genome Browser.'],
  'igv/default': ['igv', 'Chromosomes of the Integrative Genomics Viewer.'],
  'igv/alternating': ['igvAlternating', 'Integrative Genomics Viewer, two colors.'],
  'locuszoom/default': ['locuszoom', 'LocusZoom.'],
  'cosmic/hallmarks_light': ['cosmic', 'Hallmarks of Cancer, by Hanahan and Weinberg.'],
  'cosmic/hallmarks_dark': ['cosmicDark', 'Hallmarks of Cancer, by COSMIC.'],
  'cosmic/signature_substitutions': ['cosmicSignature', 'Mutational signatures, by COSMIC.'],
  'd3/category10': ['d3', 'D3, category10. The first 8 of category20 are the same.'],
  'd3/category20b': ['d3Category20b', 'D3, category20b.'],
  'd3/category20c': ['d3Category20c', 'D3, category20c.'],
  'observable/observable10': ['observable', 'Observable.'],
  'atlassian/categorical8': ['atlassian', 'Atlassian Design System.'],
  'flatui/default': ['flatui', 'Flat UI.'],
  'flatui/flattastic': ['flatuiFlattastic', 'Flat UI, by Erigon.'],
  'flatui/aussie': ['flatuiAussie', 'Flat UI, by Kate Hoolahan.'],
  'uchicago/default': ['uchicago', 'University of Chicago.'],
  'uchicago/light': ['uchicagoLight', 'University of Chicago, light.'],
  'uchicago/dark': ['uchicagoDark', 'University of Chicago, dark.'],
  'simpsons/springfield': ['simpsons', 'The Simpsons.'],
  'futurama/planetexpress': ['futurama', 'Futurama.'],
  'rickandmorty/schwifty': ['rickandmorty', 'Rick and Morty.'],
  'startrek/uniform': ['startrek', 'Star Trek.'],
  'tron/legacy': ['tron', 'Tron Legacy.'],
}

const source = `https://raw.githubusercontent.com/nanxstats/ggsci/${VERSION}/R/palettes.R`
const response = await fetch(source)
if (!response.ok) throw new Error(`${source}: ${response.status}`)

/** Continuous palettes are shades of one color, which series cannot have. */
const [discrete] = (await response.text()).split('# Continuous Color Palettes')
const palettes = new Map(
  [...discrete!.matchAll(/ggsci_db\$"(\w+)"\$"(\w+)" <- c\(([^)]*)\)/g)].map(
    ([, family, variant, colors]) => [
      `${family}/${variant}`,
      colors!.match(/#[\da-f]{6}/gi)!.map((color) => color.toLowerCase()),
    ],
  ),
)
palettes.delete('d3/category20')

const unknown = [...palettes.keys()].filter((key) => !names[key])
if (unknown.length > 0) throw new Error(`Without a name here: ${unknown.join(', ')}`)

type Mode = keyof typeof grounds

const isClear = (color: string, others: string[], mode: Mode) =>
  contrast(color, grounds[mode]) >= CONTRAST &&
  others.every((other) => distance(oklab(linear(color)), oklab(linear(other))) >= DISTANCE)

function fit(colors: string[], mode: Mode): string[] {
  const fitted: string[] = []
  for (const original of colors) {
    let color = original
    let lightness = oklab(linear(original))[0]
    while (!isClear(color, fitted, mode)) {
      lightness += mode === 'light' ? -STEP : STEP
      if (lightness < 0 || lightness > 100) throw new Error(`No place for ${original} in ${mode}`)
      color = withLightness(original, lightness)
    }
    fitted.push(color)
  }
  return fitted
}

const presets = Object.entries(names).map(([key, [name, from]]) => {
  const colors = palettes.get(key)!.slice(0, SIZE)
  const [light, dark] = [fit(colors, 'light'), fit(colors, 'dark')]
  const tokens = colors.map(
    (_, index) => `  color${index + 1}: { light: '${light[index]}', dark: '${dark[index]}' },`,
  )
  return `/** ${from} */
export const ${name} = {
${tokens.join('\n')}
  colorOther,
} satisfies Preset
`
})

writeFileSync(
  'src/themes/presets.ts',
  `// Made by scripts/presets.ts from the colors of ggsci; see THIRD-PARTY.md.
import type { Preset } from '../core/theme.ts'

const colorOther = { light: '#8b8b94', dark: '#7c7c86' } as const

${presets.join('\n')}`,
)
console.log(presets.length, 'presets')
