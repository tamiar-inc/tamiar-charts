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
const TILE_HEIGHT = 1024

/** More detail than on most screens. A power of two, as Chrome misplaces others on paper. */
const PRINT_RATIO = 4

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

  useLayoutEffect(() => {
    const node = canvas.current!
    const draw = (scale: number) => {
      const offset = Math.round(top * scale)
      // Also clears it.
      node.width = Math.ceil(width * scale)
      node.height = Math.round(bottom * scale) - offset
      // Whole pixels of the screen, so that the browser does not scale the picture.
      node.style.top = `${offset / scale}px`
      node.style.width = `${node.width / scale}px`
      node.style.height = `${node.height / scale}px`
      const context = node.getContext('2d')
      if (!context) return
      const colors = readColors(swatches.current!)
      const resolve = (color: string) => colors.get(color) ?? color
      paint(context, marks, { ratio: scale, offset, emphasis, resolve })
    }
    const drawForScreen = () => draw(ratio)
    const drawForPrint = () => draw(PRINT_RATIO)
    // Chrome has the colors of the paper only when this changes, after beforeprint.
    const print = matchMedia('print')
    const followPrint = () => (print.matches ? drawForPrint() : drawForScreen())

    const stopWaiting = whenNear(node, drawForScreen)
    node.addEventListener('contextrestored', drawForScreen)
    print.addEventListener('change', followPrint)
    window.addEventListener('beforeprint', drawForPrint)
    window.addEventListener('afterprint', drawForScreen)
    return () => {
      stopWaiting()
      node.removeEventListener('contextrestored', drawForScreen)
      print.removeEventListener('change', followPrint)
      window.removeEventListener('beforeprint', drawForPrint)
      window.removeEventListener('afterprint', drawForScreen)
    }
  }, [top, bottom, width, marks, emphasis, theme, ratio, swatches])

  return (
    <canvas
      ref={canvas}
      className="tc-canvas"
      aria-hidden="true"
      style={{ top, width, height: bottom - top }}
    />
  )
}
