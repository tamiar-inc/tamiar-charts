import { createFormatter, type Formatter } from '../core/format.ts'
import { moveMark } from '../core/geometry.ts'
import { colors, CUT_OUT, type Mark, type Style, symbolPath } from '../core/marks.ts'
import { listValues } from '../core/parts.ts'
import { type Country, readCountries } from '../core/read-parts.ts'
import { createShades, type Shades } from '../core/shades.ts'
import type { MapSpec } from '../schema/specs.ts'
import type { ChartComponent } from '../view/chart.ts'
import { errorFrame } from '../view/frame.ts'
import type { World } from '../world/index.ts'
import {
  type ChartModel,
  createPlotted,
  DEFAULT_HEIGHT,
  type Kind,
  type SelectExtras,
} from './plotted-chart.ts'

export type CountrySelection = { code: string; value: number }
export type CountryExtras = SelectExtras<CountrySelection>
export type MapChartProps = Omit<MapSpec, 'type'> & CountryExtras

type Region = Country & { name: string }

type MapModel = ChartModel<CountrySelection> & {
  /** Those on the map, which are the ones to point at. */
  regions: Region[]
  format: Formatter
  shades: Shades
}

/** Radius of a country whose shape is smaller than that. */
const POINT = 3.5
const REACH = 8

export const mapKind = (world: World | null): Kind<MapModel, CountrySelection> => ({
  type: 'map',
  read(spec, { locale, text, loading }) {
    const { options, issues } = readCountries(spec, loading)
    const format = createFormatter(options.format, locale)
    const names = new Intl.DisplayNames(locale, { type: 'region' })
    const countries = options.countries.map((country): Region => ({
      ...country,
      name: names.of(country.code) ?? country.code,
    }))
    const unmapped = options.unmapped.map(({ label, value }) => ({ name: label, value }))
    const all = [...countries, ...unmapped]
    const isOnMap = ({ code }: Region) => !world || world.countries.has(code)
    const regions = countries.filter(isOnMap)
    const missing = [...countries.filter((region) => !isOnMap(region)), ...unmapped]
    const print = ({ name, value }: (typeof all)[number]) => `${name} ${format.full(value)}`
    const shades = createShades(
      regions.map(({ value }) => value),
      format,
    )
    const model: MapModel = {
      regions,
      format,
      shades,
      frame: options.frame,
      empty: all.length === 0,
      legend: [
        {
          name: text.noData,
          swatch: { kind: 'empty', color: colors.axis, slot: 1 },
          passive: true,
        },
      ],
      showLegend: options.legend ?? regions.length > 0,
      scale: options.legend === false || regions.length === 0 ? undefined : shades,
      notes: missing.length > 0 ? [text.notOnMap(missing.map(print).join(', '))] : [],
      summary: listValues(
        all
          .toSorted((a, b) => b.value - a.value)
          .map(({ name, value }) => ({ label: name, value: format.full(value) })),
        text,
      ),
      table: () => ({
        columns: [text.country, text.value],
        rows: all.map(({ name, value }) => [name, format.full(value)]),
      }),
      describe({ index }) {
        const region = regions[index]
        return (
          (region && {
            title: region.name,
            rows: [{ name: text.value, value: format.full(region.value) }],
          }) ??
          null
        )
      },
      select({ index }) {
        const { code, value } = regions[index]!
        return { code, value }
      },
    }
    return { model, issues }
  },

  layout({ regions, shades }, { width, height }, _measure, { text }) {
    const nothing = { width, height, find: () => null, move: () => null, highlight: () => [] }
    if (!world) {
      return {
        ...nothing,
        marks: [],
        labels: [
          { x: width / 2, y: height / 2, anchor: 'middle', label: text.loading, quiet: true },
        ],
        anchor: () => ({ x: 0, y: 0 }),
      }
    }
    const { size, countries, rest, find } = world
    const scale = Math.min(width / size.width, height / size.height)
    const left = (width - size.width * scale) / 2
    const top = (height - size.height * scale) / 2
    const values = new Map(regions.map((region, index) => [region.code, { ...region, index }]))
    const land = (path: string, style: Style): Mark => ({
      kind: 'path',
      path,
      x: left,
      y: top,
      scale,
      lineWidth: 0.5,
      ...style,
    })
    // An outline is no shade of anything.
    const unknown = { fill: CUT_OUT, stroke: colors.axis }
    const placeOf = ({ code }: Region) => {
      const { x, y, path, extent } = countries.get(code)!
      const isSmall = extent * scale < 2 * POINT
      return { x: left + x * scale, y: top + y * scale, path: isSmall ? null : path }
    }
    const small = regions.flatMap((region, index) => {
      const { path, x, y } = placeOf(region)
      return path ? [] : [{ index, x, y, value: region.value }]
    })
    const outlines = [...countries].flatMap(([code, { path }]) =>
      path ? [{ path, region: values.get(code) }] : [],
    )
    return {
      ...nothing,
      marks: [
        ...rest.map((path) => land(path, unknown)),
        ...outlines.filter(({ region }) => !region).map(({ path }) => land(path, unknown)),
        ...outlines.flatMap(({ path, region }) =>
          region ? [land(path, shades.of(region.value)), land(path, { stroke: CUT_OUT })] : [],
        ),
        ...small.flatMap(({ x, y, value }): Mark[] => {
          const point = { kind: 'path' as const, path: symbolPath(1), x, y, scale: POINT / 4 }
          const { fill, opacity } = shades.of(value)
          return [
            { ...point, fill: CUT_OUT },
            { ...point, fill, opacity },
            { ...point, stroke: fill! },
          ]
        }),
      ],
      find(x, y) {
        const [near] = small
          .map((point) => ({ ...point, distance: Math.hypot(point.x - x, point.y - y) }))
          .filter(({ distance }) => distance <= REACH)
          .sort((a, b) => a.distance - b.distance)
        const code = near ? null : find((x - left) / scale, (y - top) / scale)
        const index = near?.index ?? values.get(code ?? '')?.index
        return index === undefined ? null : { index, series: 0 }
      },
      move: (active, key) => moveMark([regions.length], active, key),
      anchor: ({ index }) => placeOf(regions[index]!),
      highlight({ index }) {
        const { x, y, path } = placeOf(regions[index]!)
        if (!path) return [{ kind: 'circle', class: 'tc-outline', cx: x, cy: y, r: POINT + 2 }]
        return [
          {
            kind: 'path',
            class: 'tc-outline',
            d: path,
            transform: `translate(${left} ${top}) scale(${scale})`,
            'vector-effect': 'non-scaling-stroke',
          },
        ]
      },
    }
  },
})

let loaded: World | null = null

/** The borders are as large as all charts together, so they come when a map is shown. */
export const MapChart: ChartComponent<MapChartProps> = {
  type: 'map',
  height: DEFAULT_HEIGHT,
  create(host) {
    let kind = mapKind(loaded)
    let isAsked = loaded !== null
    let failure: Error | null = null
    const view = createPlotted(host, () => kind)
    const load = async () => {
      isAsked = true
      try {
        loaded = (await import('../world/index.ts')).world
        kind = mapKind(loaded)
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error))
      }
      host.refresh()
    }
    return {
      ...view,
      render(props, config) {
        if (!failure) return view.render(props, config)
        const { text } = config
        return errorFrame(host, props, failure, {
          type: text.types.map,
          text,
          height: DEFAULT_HEIGHT,
        })
      },
      settle() {
        view.settle?.()
        if (!isAsked) void load()
      },
    }
  },
}
