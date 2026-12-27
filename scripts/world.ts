/**
 * Makes src/world/shapes.ts from the country borders of Natural Earth (public domain), as
 * packaged by world-atlas (ISC). The map is projected here, so that a page does not have to.
 */
import { writeFileSync } from 'node:fs'
import { type GeoPermissibleObjects, geoCentroid, geoEqualEarth, geoPath } from 'd3-geo'
import type { Feature, FeatureCollection } from 'geojson'
import { numericToAlpha2 } from 'i18n-iso-countries'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import borders from 'world-atlas/countries-110m.json'
import details from 'world-atlas/countries-50m.json'

const WIDTH = 2000

const countriesOf = (atlas: unknown): Feature[] => {
  const topology = atlas as Topology<{ countries: GeometryCollection }>
  const { features } = feature(topology, topology.objects.countries) as FeatureCollection
  // It would take a quarter of the height.
  return features.filter(({ id }) => id !== '010')
}

/** Borders that no code belongs to are drawn as land. */
const codeOf = ({ id, properties }: Feature): string =>
  properties?.name === 'Kosovo' ? 'XK' : (numericToAlpha2(String(id)) ?? '')

const large = countriesOf(borders)
const world: GeoPermissibleObjects = { type: 'FeatureCollection', features: large }
// Countries are as large as they are, compared with each other.
const projection = geoEqualEarth().fitWidth(WIDTH, world)

type Ring = [x: number, y: number][]

/** Whole numbers, without the points that fall together. */
function ringsOf(country: Feature): Ring[] {
  const rings: Ring[] = []
  const add = (x: number, y: number) => {
    const point: Ring[number] = [Math.round(x), Math.round(y)]
    const last = rings.at(-1)!.at(-1)
    if (last?.[0] !== point[0] || last[1] !== point[1]) rings.at(-1)!.push(point)
  }
  geoPath(projection, {
    moveTo(x: number, y: number) {
      rings.push([])
      add(x, y)
    },
    lineTo: add,
    closePath() {},
    beginPath() {},
    arc() {},
  })(country)
  return rings.filter((ring) => ring.length > 2)
}

/** Relative steps are shorter to write. */
function write(ring: Ring): string {
  const pair = ([x, y]: number[]) => `${x}${y! < 0 ? '' : ' '}${y}`
  const steps = ring
    .slice(1)
    .map(([x, y], index) => pair([x - ring[index]![0], y - ring[index]![1]]))
  return `M${pair(ring[0]!)}l${steps.join(' ').replaceAll(' -', '-')}z`
}

const shapes = large.map((country) => [codeOf(country), ringsOf(country).map(write).join('')])
const known = new Set(shapes.map(([code]) => code))
const points = countriesOf(details)
  .filter((country) => !known.has(codeOf(country)))
  .map((country): [string, ...number[]] => [
    codeOf(country),
    ...projection(geoCentroid(country))!.map(Math.round),
  ])
  .sort(([a], [b]) => a.localeCompare(b))

const height = Math.ceil(geoPath(projection).bounds(world)[1][1])
const lines = (entries: unknown[]) =>
  entries.map((entry) => `  ${JSON.stringify(entry)},`).join('\n')
writeFileSync(
  'src/world/shapes.ts',
  `// Made by scripts/world.ts from Natural Earth (public domain); see THIRD-PARTY.md.

/** Size of the map, in the units of all shapes. */
export const size = { width: ${WIDTH}, height: ${height} }

/** ISO 3166-1 alpha-2 code, empty for land without one, and the borders as an SVG path. */
export const shapes: [code: string, path: string][] = [
${lines(shapes)}
]

/** Countries that are too small for borders, by the middle of them. */
export const points: [code: string, x: number, y: number][] = [
${lines(points)}
]
`,
)
console.log(shapes.length, 'shapes', points.length, 'points')
