import { colors, CUT_OUT, type Mark } from '../core/marks.ts'
import { paint } from '../core/paint.ts'
import { type Element, h } from './element.ts'
import { createEffect, type Effect, memo } from './memo.ts'
import { followPixelRatio } from './pixel-ratio.ts'
import { whenNear } from './when-near.ts'

/** Browsers limit the size of a canvas, so a tall plot has several. */
const TILE_HEIGHT = 1024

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
  const tiles: Tile[] = []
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
      ...Array.from({ length: Math.ceil(height / TILE_HEIGHT) }, (_, index) => {
        const tile = (tiles[index] ??= { node: null, painting: createEffect() })
        const top = index * TILE_HEIGHT
        return h('canvas', {
          key: `tile ${index}`,
          class: 'tc-canvas',
          'aria-hidden': true,
          style: { top, width, height: bottomOf(top, height) - top },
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
      const { width, height, marks, emphasis } = picture
      const ratio = devicePixelRatio
      const resolved = [...readColors(swatches!).values()].join()
      tiles.forEach(({ node, painting }, index) => {
        if (!node) return
        const top = index * TILE_HEIGHT
        painting.run([width, bottomOf(top, height), marks, emphasis, resolved, ratio], () =>
          keepPainted(node, ratio, (scale, ground) =>
            drawTile(node, picture, top, swatches!, scale, ground),
          ),
        )
      })
    },

    destroy(): void {
      zoom.stop()
      around.stop()
      for (const { painting } of tiles) painting.stop()
    },
  }
}

const bottomOf = (top: number, height: number) => Math.min(height, top + TILE_HEIGHT)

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

/** The part of a picture that is on one canvas. */
function drawTile(
  canvas: HTMLCanvasElement,
  { width, height, marks, emphasis }: Picture,
  top: number,
  swatches: HTMLElement,
  scale: number,
  ground?: string,
): void {
  const offset = Math.round(top * scale)
  // Chrome tells of printing twice. What is only cleared in between is a white box in a PDF.
  if (ground) canvas.width = 0
  // Also clears it.
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.round(bottomOf(top, height) * scale) - offset
  // Whole pixels of the screen, so that the browser does not scale the picture.
  canvas.style.top = `${offset / scale}px`
  canvas.style.width = `${canvas.width / scale}px`
  canvas.style.height = `${canvas.height / scale}px`
  const context = canvas.getContext('2d')
  if (!context) return
  const resolved = readColors(swatches)
  const resolve = (color: string) => resolved.get(color) ?? color
  paint(context, marks, { ratio: scale, offset, emphasis, ground, resolve })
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
  // Paper has another width, so a chart can start here while it is printed, and all of it is near.
  let stopWaiting = () => {}
  if (print.matches) drawForPrint()
  else stopWaiting = whenNear(canvas, drawForMedium)
  canvas.addEventListener('contextrestored', drawForMedium)
  print.addEventListener('change', drawForMedium)
  window.addEventListener('beforeprint', drawForPrint)
  window.addEventListener('afterprint', drawForScreen)
  return () => {
    stopWaiting()
    canvas.removeEventListener('contextrestored', drawForMedium)
    print.removeEventListener('change', drawForMedium)
    window.removeEventListener('beforeprint', drawForPrint)
    window.removeEventListener('afterprint', drawForScreen)
  }
}
