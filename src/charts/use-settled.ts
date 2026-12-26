import { useState } from 'react'
import { MIN_HEIGHT, type Props } from '../core/read.ts'
import type { ChartExtras } from '../parts/frame.tsx'

/** Props known to be complete: those of the last chart that was not loading. */
export function useSettled(extras: ChartExtras): Props {
  const props = extras as Props
  // A height given from the start is the host's, and reserves the place of the chart.
  const [settled, setSettled] = useState<Props>(() =>
    Number(props.height) >= MIN_HEIGHT ? { height: props.height } : {},
  )
  if (!extras.loading && settled !== props) setSettled(props)
  return settled
}
