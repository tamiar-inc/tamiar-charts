import { use } from 'react'

type ChartModule = typeof import('@tamiar/charts/react')

let loaded: ChartModule | undefined
let pending: Promise<ChartModule> | undefined

/** All chart types; only pages with a chart load them. */
export const loadChartModule = (): Promise<ChartModule> =>
  (pending ??= import('@tamiar/charts/react').then((module) => (loaded = module)))

export const useChartModule = (): ChartModule => loaded ?? use(loadChartModule())
