import { trimPartialSpec } from '@tamiar/charts'
import type { ChartSpec } from '@tamiar/charts/schema'
import { RotateCwIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LiveChart } from '@/components/live-chart'
import { Button } from '@/components/ui/button'
import { parsePartialJson } from '../../../../demo/partial-json.ts'

const START_AFTER = 1000
const TICK = 30
const CHARACTERS_PER_TICK = 4

/** A spec as a model writes it, next to its chart. Finished on the server and for reduced motion. */
export function StreamDemo({ spec }: { spec: ChartSpec }) {
  const text = useMemo(() => JSON.stringify(spec, null, 2), [spec])
  const [length, setLength] = useState(text.length)
  const code = useRef<HTMLPreElement>(null)
  const isStreaming = length < text.length

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setLength(0), START_AFTER)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!isStreaming) return
    const timer = setInterval(
      () => setLength((old) => Math.min(old + CHARACTERS_PER_TICK, text.length)),
      TICK,
    )
    return () => clearInterval(timer)
  }, [isStreaming, text])

  useEffect(() => {
    if (isStreaming) code.current?.scrollTo({ top: code.current.scrollHeight })
  }, [isStreaming, length])

  const written = text.slice(0, length)
  const shown = isStreaming
    ? { ...trimPartialSpec((parsePartialJson(written) ?? {}) as ChartSpec), type: spec.type }
    : spec
  return (
    <div className="bg-card grid overflow-hidden rounded-2xl border lg:grid-cols-[2fr_3fr]">
      <div className="relative border-b lg:border-e lg:border-b-0">
        <pre
          ref={code}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls
          tabIndex={0}
          aria-label="Spec of the chart"
          className="text-muted-foreground h-56 overflow-auto p-5 font-mono text-xs leading-5 lg:h-96"
        >
          {written}
        </pre>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Write it again"
          title="Write it again"
          className="absolute end-3 bottom-3"
          onClick={() => setLength(0)}
        >
          <RotateCwIcon />
        </Button>
      </div>
      <div className="min-w-0 p-5">
        <LiveChart spec={{ ...shown, height: 344 } as ChartSpec} loading={isStreaming} />
      </div>
    </div>
  )
}
