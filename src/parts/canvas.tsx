import {
  type ReactElement,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Mark } from '../core/marks.ts'
import { paint } from '../core/paint.ts'
import { usePixelRatio } from './use-pixel-ratio.ts'
import { whenNear } from './when-near.ts'

/** Browsers limit the size of a canvas, so a tall plot has several. */
const TILE_HEIGHT = 2048

/** Paper shows more detail than most screens. */
const PRINT_RATIO = 3

type CanvasProps = {
  width: number
  height: number
  marks: Mark[]
  /** The series to bring forward, if any. */
  emphasis: string | null
}

/** Paints marks; everything that follows the pointer or can be read lies on top of it. */
export function Canvas({ width, height, marks, emphasis }: CanvasProps): ReactElement {
  const swatches = useRef<HTMLSpanElement>(null)
  const [theme, setTheme] = useState(0)
  const colors = useMemo(
    () =>
      [...new Set(marks.flatMap(({ fill, stroke }) => [fill, stroke]))].filter((color) => color),
    [marks],
  )
  return (
    <>
      {/*
        The browser resolves the colors, and a transition tells when one changes, whatever the
        cause. They come first, so that they are there when the tiles are drawn.
      */}
      <span
        ref={swatches}
        className="tc-colors"
        aria-hidden="true"
        onTransitionEnd={() => setTheme((count) => count + 1)}
      >
        {colors.map((color) => (
          <i key={color} data-color={color} style={{ color }} />
        ))}
      </span>
      {Array.from({ length: Math.ceil(height / TILE_HEIGHT) }, (_, index) => (
        <Tile
          key={index}
          top={index * TILE_HEIGHT}
          bottom={Math.min(height, (index + 1) * TILE_HEIGHT)}
          swatches={swatches}
          {...{ width, marks, emphasis, theme }}
        />
      ))}
    </>
  )
}

function readColors(swatches: HTMLElement): Map<string, string> {
  return new Map(
    Array.from(swatches.querySelectorAll('i'), (node) => [
      node.dataset.color!,
      getComputedStyle(node).color,
    ]),
  )
}

function Tile({
  top,
  bottom,
  width,
  marks,
  emphasis,
  theme,
  swatches,
}: Omit<CanvasProps, 'height'> & {
  top: number
  bottom: number
  /** Changes with the colors. */
  theme: number
  swatches: RefObject<HTMLSpanElement | null>
}): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const ratio = usePixelRatio()
  // Whole pixels of the screen, so that the browser does not scale the picture.
  const place = (edge: number) => Math.round(edge * ratio) / ratio

  useLayoutEffect(() => {
    const node = canvas.current!
    const draw = (scale: number) => {
      const offset = Math.round(top * scale)
      // Also clears it.
      node.width = Math.ceil(width * scale)
      node.height = Math.round(bottom * scale) - offset
      const context = node.getContext('2d')
      if (!context) return
      const colors = readColors(swatches.current!)
      const resolve = (color: string) => colors.get(color) ?? color
      paint(context, marks, { ratio: scale, offset, emphasis, resolve })
    }
    const drawForScreen = () => draw(ratio)
    const drawForPrint = () => draw(Math.max(ratio, PRINT_RATIO))

    const stopWaiting = whenNear(node, drawForScreen)
    node.addEventListener('contextrestored', drawForScreen)
    window.addEventListener('beforeprint', drawForPrint)
    window.addEventListener('afterprint', drawForScreen)
    return () => {
      stopWaiting()
      node.removeEventListener('contextrestored', drawForScreen)
      window.removeEventListener('beforeprint', drawForPrint)
      window.removeEventListener('afterprint', drawForScreen)
    }
  }, [top, bottom, width, marks, emphasis, theme, ratio, swatches])

  return (
    <canvas
      ref={canvas}
      className="tc-canvas"
      aria-hidden="true"
      style={{
        top: place(top),
        width: Math.ceil(width * ratio) / ratio,
        height: place(bottom) - place(top),
      }}
    />
  )
}
