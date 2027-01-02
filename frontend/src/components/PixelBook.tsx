import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { canTurnPages, drawBook, drawTurn, leafPose, turnFrameMs, turnFrames, turnHeadroom } from '../utils/pixelBook'

/** Sizes the canvas to the pixel grid and returns its context, or nothing while it is hidden. */
function fit(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect()
  const pixel = parseFloat(getComputedStyle(canvas).getPropertyValue('--pixel')) || 3
  canvas.width = Math.round(width / pixel)
  canvas.height = Math.round(height / pixel)
  return canvas.width > 40 && canvas.height > 40 ? canvas.getContext('2d') : null
}

/** Notebook drawn behind the content of a `.pixel-book` container. */
export function PixelBook({ spread = false }: { spread?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const draw = () => {
      const context = fit(canvas)
      if (context) drawBook(context, canvas.width, canvas.height, spread)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [spread])
  return <canvas ref={ref} aria-hidden="true" className="pixel-book-cover" />
}

interface PageTurnProps {
  spread: boolean
  back: boolean
  /** Content of the page being lifted. */
  front: ReactNode
  /** Content on its other side, seen once it lands. */
  behind?: ReactNode
  onDone: () => void
}

/** Plays one page turn over a `.pixel-book` container, carrying the page content along. */
export function PageTurn({ spread, back, front, behind, onDone }: PageTurnProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  const behindRef = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })
  useLayoutEffect(() => {
    const canvas = ref.current!
    const leaves = { front: frontRef.current!, behind: behindRef.current! }
    let step = 0
    let timer = 0
    function play() {
      const context = step < turnFrames && canTurnPages() ? fit(canvas) : null
      if (!context) return done.current()
      // A spread turns the left page over when going back; a single page returns from the binding.
      const index = back && !spread ? turnFrames - 1 - step : step
      const mirror = back && spread
      drawTurn(context, canvas.width, canvas.height, index, spread, mirror)
      const pixel = canvas.getBoundingClientRect().width / canvas.width
      const { face, left, top, width, height, transform, clipPath } = leafPose(canvas.width, canvas.height - turnHeadroom, index, spread, mirror, pixel)
      for (const [name, leaf] of Object.entries(leaves)) {
        leaf.hidden = name !== face
        Object.assign(leaf.style, {
          left: left * pixel + 'px', top: top * pixel + 'px', width: width * pixel + 'px', height: height * pixel + 'px', transform, clipPath,
        })
      }
      step++
      timer = window.setTimeout(play, turnFrameMs)
    }
    play()
    return () => window.clearTimeout(timer)
  }, [spread, back])
  return <div aria-hidden="true" inert className="page-turn">
    <canvas ref={ref} style={{ top: `calc(${-turnHeadroom} * var(--pixel))`, height: `calc(100% + ${turnHeadroom} * var(--pixel))` }} />
    <div className="page-leaves">
      <div ref={frontRef} className="page-leaf">{front}</div>
      <div ref={behindRef} className="page-leaf">{behind}</div>
    </div>
  </div>
}
