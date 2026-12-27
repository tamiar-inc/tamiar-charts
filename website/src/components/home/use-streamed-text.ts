import { useEffect, useRef, useState } from 'react'

const START_AFTER = 1000
const TICK = 30
const CHARACTERS_PER_TICK = 4

/**
 * What a model has written of a text so far. Finished on the server and for reduced motion, unless
 * `rewrite` is called. The element with `scroller` follows the end.
 */
export function useStreamedText<Scroller extends Element>(text: string) {
  const [length, setLength] = useState(Infinity)
  const scroller = useRef<Scroller>(null)
  const isStreaming = length < text.length

  const rewrite = () => setLength(0)
  const autoplay = () =>
    setLength(matchMedia('(prefers-reduced-motion: reduce)').matches ? Infinity : 0)

  useEffect(() => {
    const timer = setTimeout(autoplay, START_AFTER)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!isStreaming) return
    const timer = setInterval(() => setLength((old) => old + CHARACTERS_PER_TICK), TICK)
    return () => clearInterval(timer)
  }, [isStreaming])

  useEffect(() => {
    if (length < Infinity) scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [length])

  return { written: text.slice(0, length), isStreaming, scroller, rewrite, autoplay }
}
