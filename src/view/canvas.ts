import { colors, CUT_OUT, type Mark } from '../core/marks.ts'
import { paint } from '../core/paint.ts'
import { type Element, h } from './element.ts'
import { createEffect, type Effect, memo } from './memo.ts'
import { followPixelRatio } from './pixel-ratio.ts'
import { isShown, whenNear } from './when-near.ts'

/** Browsers draw nothing on a canvas over their limits, so a tall or wide plot has several. */
const TILE = { width: 2048, height: 1024 }

/** More detail than on most screens. A power of two, as Chrome misplaces others on paper. */
const PRINT_RATIO = 4

export type Picture = {
  width: number
  height: number
  /** Painted once per change; what the pointer does is drawn over it. */
  marks: Mark[]
  /** The series to bring forward, if any. */
  emphasis: string | null
}

/** Paints marks; everything that follows the pointer or can be read lies on top of it. */
export function createCanvas(refresh: () => void) {
  let swatches: HTMLElement | null = null
  const tiles = new Map<string, Tile>()
  const zoom = createEffect()
  const around = createEffect()
  const findColors = memo(colorsOf)

  return {
    render: ({ width, height, marks }: Picture): Element[] => [
      // The browser resolves the colors, and a transition tells when one changes, whatever the
      // cause.
      h(
        'span',
        {
          class: 'tc-colors',
          'aria-hidden': true,
          ref: (node: HTMLElement | null) => (swatches = node),
          ontransitionend: refresh,
        },
        findColors(marks).map((color) =>
          h('i', { key: color, 'data-color': color, style: { color } }),
        ),
      ),
      ...partsOf({ width, height }).map(({ key, left, top, right, bottom }) => {
        const tile = tiles.get(key) ?? { node: null, painting: createEffect() }
        tiles.set(key, tile)
        return h('canvas', {
          key,
          class: 'tc-canvas',
          'aria-hidden': true,
          style: { left, top, width: right - left, height: bottom - top },
          ref(node: HTMLCanvasElement | null) {
            tile.node = node
            tile.painting.stop()
          },
        })
      }),
    ],

    settle(picture: Picture): void {
      zoom.run([], () => followPixelRatio(refresh))
      // Firefox ends the transition of a color here before that of the element it comes from.
      around.run([], () => {
        const follow = ({ propertyName, target }: TransitionEvent) => {
          if (propertyName === 'color' && (target as Node).contains(swatches)) refresh()
        }
        document.addEventListener('transitionend', follow)
        return () => document.removeEventListener('transitionend', follow)
      })
      const { marks, emphasis } = picture
      const ratio = devicePixelRatio
      const resolved = [...readColors(swatches!).values()].join()
      for (const part of partsOf(picture)) {
        const { node, painting } = tiles.get(part.key)!
        if (!node) continue
        painting.run([part.right, part.bottom, marks, emphasis, resolved, ratio], () =>
          keepPainted(node, ratio, (scale, ground) =>
            drawPart(node, picture, part, swatches!, scale, ground),
          ),
        )
      }
    },

    destroy(): void {
      zoom.stop()
      around.stop()
      for (const { painting } of tiles.values()) painting.stop()
    },
  }
}

type Part = { key: string; left: number; top: number; right: number; bottom: number }

/** What of a picture is on which canvas. */
function partsOf({ width, height }: Pick<Picture, 'width' | 'height'>): Part[] {
  const startsOf = (length: number, step: number) =>
    Array.from({ length: Math.ceil(length / step) }, (_, index) => index * step)
  return startsOf(height, TILE.height).flatMap((top) =>
    startsOf(width, TILE.width).map((left) => ({
      key: `tile ${left} ${top}`,
      left,
      top,
      right: Math.min(width, left + TILE.width),
      bottom: Math.min(height, top + TILE.height),
    })),
  )
}

const colorsOf = (marks: Mark[]) =>
  [...new Set([colors.ground, ...marks.flatMap(({ fill, stroke }) => [fill, stroke])])].filter(
    (color) => !!color && color !== CUT_OUT,
  ) as string[]

const readColors = (swatches: HTMLElement): Map<string, string> =>
  new Map(
    Array.from(swatches.querySelectorAll('i'), (node) => [
      node.dataset.color!,
      getComputedStyle(node).color,
    ]),
  )

type Tile = { node: HTMLCanvasElement | null; painting: Effect }

function drawPart(
  canvas: HTMLCanvasElement,
  { width, marks, emphasis }: Picture,
  { left, top, right, bottom }: Part,
  swatches: HTMLElement,
  scale: number,
  ground?: string,
): void {
  const [x, y] = [Math.round(left * scale), Math.round(top * scale)]
  // Chrome tells of printing twice. What is only cleared in between is a white box in a PDF.
  if (ground) canvas.width = 0
  // Also clears it.
  canvas.width = (right === width ? Math.ceil : Math.round)(right * scale) - x
  canvas.height = Math.round(bottom * scale) - y
  // Whole pixels of the screen, so that the browser does not scale the picture.
  canvas.style.left = `${x / scale}px`
  canvas.style.top = `${y / scale}px`
  canvas.style.width = `${canvas.width / scale}px`
  canvas.style.height = `${canvas.height / scale}px`
  const context = canvas.getContext('2d')
  if (!context) return
  const resolved = readColors(swatches)
  const resolve = (color: string) => resolved.get(color) ?? color
  const area = { x, y, width: canvas.width, height: canvas.height }
  paint(context, marks, { ratio: scale, area, emphasis, ground, resolve })
}

/** Draws now or when it comes near, and again for paper or when the browser lost the picture. */
function keepPainted(
  canvas: HTMLCanvasElement,
  ratio: number,
  draw: (scale: number, ground?: string) => void,
): () => void {
  const drawForScreen = () => draw(ratio)
  const drawForPrint = () => draw(PRINT_RATIO, colors.ground)
  // Chrome has the colors of the paper only when this changes, after beforeprint.
  const print = matchMedia('print')
  const drawForMedium = () => (print.matches ? drawForPrint() : drawForScreen())
  // Paper shows all of a page, but not what is out of sight in a chart that scrolls.
  const ifShown = (draw: () => void) => () => {
    if (isShown(canvas)) draw()
  }
  const change = ifShown(drawForMedium)
  const before = ifShown(drawForPrint)
  const after = ifShown(drawForScreen)
  // Paper has another width, so a chart can start here while it is printed.
  let stopWaiting = () => {}
  if (print.matches && isShown(canvas)) drawForPrint()
  else stopWaiting = whenNear(canvas, drawForMedium)
  canvas.addEventListener('contextrestored', drawForMedium)
  print.addEventListener('change', change)
  window.addEventListener('beforeprint', before)
  window.addEventListener('afterprint', after)
  return () => {
    stopWaiting()
    canvas.removeEventListener('contextrestored', drawForMedium)
    print.removeEventListener('change', change)
    window.removeEventListener('beforeprint', before)
    window.removeEventListener('afterprint', after)
  }
}
