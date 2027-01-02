import { useEffect, useLayoutEffect, useRef } from 'react'
import { canTurnPages, drawBook, drawTurn, turnFrameMs, turnFrames, turnHeadroom } from '../utils/pixelBook'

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

/** Plays one page turn over a `.pixel-book` container. Give it a new key to play again. */
export function PageTurn({ spread = false, back = false, onDone }: { spread?: boolean; back?: boolean; onDone?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })
  useLayoutEffect(() => {
    const canvas = ref.current!
    let step = 0
    let timer = 0
    function play() {
      const context = step < turnFrames && canTurnPages() ? fit(canvas) : null
      if (!context) {
        canvas.width = 0
        canvas.hidden = true
        done.current?.()
        return
      }
      // A spread turns the left page over when going back; a single page returns from the binding.
      drawTurn(context, canvas.width, canvas.height, back && !spread ? turnFrames - 1 - step : step, spread, back && spread)
      step++
      timer = window.setTimeout(play, turnFrameMs)
    }
    canvas.hidden = false
    play()
    return () => window.clearTimeout(timer)
  }, [spread, back])
  return <canvas ref={ref} aria-hidden="true" className="page-turn" style={{ top: `calc(${-turnHeadroom} * var(--pixel))`, height: `calc(100% + ${turnHeadroom} * var(--pixel))` }} />
}
