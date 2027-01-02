// Draws the notebook and its turning page on a low-resolution grid that CSS scales up.
type RGB = [number, number, number]
const ink: RGB = [43, 22, 40]
const leather: RGB = [74, 42, 58]
const leatherLight: RGB = [112, 66, 80]
const paper: RGB = [244, 219, 176]
const paperShade: RGB = [223, 174, 138]
const pageEdges: RGB[] = [[217, 180, 140], [138, 74, 92], [236, 203, 158], [160, 98, 104]]
const gold: RGB = [255, 185, 49]
const goldLight: RGB = [255, 240, 184]
const goldShade: RGB = [217, 115, 31]
const ribbon: RGB = [138, 31, 69]

// Distance from the canvas edge to the sheet, in grid pixels. Keep in step with .pixel-book in index.css.
const side = 9
const top = 7
const bottom = 12

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
export const canTurnPages = () => !reducedMotion.matches

export const turnFrameMs = 70
/** Grid rows above the book that a lifted page may cover. */
export const turnHeadroom = 8

/** Stable pseudo-random value, so the torn edges do not change between redraws. */
function noise(n: number) {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return value - Math.floor(value)
}

function sheetShape(width: number, height: number, spread: boolean) {
  const spine = spread ? Math.floor(width / 2) : side
  const pageWidth = spread ? spine - side : width - 2 * side
  // Both pages of a spread bulge in the middle and dip into the spine.
  const arch = (x: number) => {
    if (!spread) return 0
    const u = Math.min(1, Math.abs(x - spine) / pageWidth)
    return Math.round(6 * Math.sin(Math.PI * (0.12 + 0.76 * u)))
  }
  return {
    spine, pageWidth,
    upper: (x: number) => top + (spread ? 2 : 0) - arch(x),
    lower: (x: number) => height - bottom + (spread ? 2 : 0) - arch(x),
  }
}

function painter(context: CanvasRenderingContext2D, width: number, height: number) {
  const image = context.createImageData(width, height)
  const dot = (x: number, y: number, [r, g, b]: RGB) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    image.data.set([r, g, b, 255], 4 * (y * width + x))
  }
  const box = (x: number, y: number, w: number, h: number, color: RGB) => {
    for (let row = y; row < y + h; row++) for (let column = x; column < x + w; column++) dot(column, row, color)
  }
  return { dot, box, flush: () => context.putImageData(image, 0, 0) }
}

export function drawBook(context: CanvasRenderingContext2D, width: number, height: number, spread: boolean) {
  const { dot, box, flush } = painter(context, width, height)
  const { spine, upper, lower } = sheetShape(width, height, spread)
  const coverTop = 4

  // Leather cover.
  box(1, coverTop, width - 2, height - coverTop - 1, ink)
  box(2, coverTop + 1, width - 4, height - coverTop - 3, leather)
  for (let y = coverTop + 3; y < height - 4; y += 4) { dot(2, y, leatherLight); dot(width - 3, y, leatherLight) }
  for (let x = 4; x < width - 4; x += 5) dot(x, height - 4, leatherLight)

  // Stacked page edges at both sides and below the sheet.
  for (let layer = 0; layer < 4; layer++) {
    const color = pageEdges[layer]
    for (let y = top + 3 - Math.floor(layer / 2); y < height - 6; y++) {
      const worn = noise(layer * 997 + y) > 0.94
      dot(4 + layer, y, worn ? ink : color)
      dot(width - 5 - layer, y, noise(layer * 613 + y) > 0.94 ? ink : color)
    }
  }
  for (let x = 4; x < width - 4; x++) {
    for (let layer = 0; layer < 5; layer++) {
      const y = lower(x) + 1 + layer
      if (y < height - 4) dot(x, y, noise(x * 31 + layer * 7) > 0.95 ? ink : pageEdges[layer % 4])
    }
  }

  // Top sheet with a dark outline.
  for (let x = side - 1; x <= width - side; x++) {
    const edge = x === side - 1 || x === width - side
    for (let y = upper(x); y <= lower(x); y++) {
      const outline = edge || y === upper(x) || y === lower(x) || y < upper(x - 1) || y < upper(x + 1)
      dot(x, y, outline ? ink : paper)
    }
  }

  // Torn nicks along the outline.
  for (let y = top + 8; y < height - bottom - 8; y++) {
    for (const [x, inward, seed] of [[side, 1, 3], [width - side - 1, -1, 7]]) {
      const value = noise(y * seed)
      if (value < 0.045) {
        const depth = 1 + Math.floor(value * 60)
        for (let i = 0; i < depth; i++) dot(x + i * inward, y, ink)
        dot(x, y + 1, ink)
        dot(x + depth * inward, y, paperShade)
      } else if (value > 0.9) dot(x, y, paperShade)
    }
  }
  for (let x = side + 8; x < width - side - 8; x++) {
    const value = noise(x * 5)
    if (value < 0.02) {
      dot(x, upper(x) + 1, ink); dot(x, upper(x) + 2, ink); dot(x + 1, upper(x + 1) + 1, ink)
    } else if (value > 0.98) {
      for (let i = 1; i < 4; i++) dot(x, lower(x) - i, ink)
      dot(x - 1, lower(x - 1) - 1, ink); dot(x + 1, lower(x + 1) - 1, ink)
    }
  }

  if (spread) {
    for (let y = upper(spine) + 1; y < lower(spine); y++) {
      dot(spine - 1, y, paperShade)
      dot(spine + 1, y, paperShade)
      dot(spine, y, noise(Math.floor(y / 5)) > 0.35 ? pageEdges[3] : paperShade)
    }
    for (let y = upper(spine) + 1; y < upper(spine) + 4; y++) dot(spine, y, ink)
  }

  // Ribbon bookmark below the pages.
  const mark = Math.round(width * (spread ? 0.3 : 0.84))
  for (let y = lower(mark) + 1; y < height; y++) box(mark, y, 5, 1, ribbon)
  dot(mark + 2, height - 1, ink)

  // Metal corners.
  const arm = Math.min(16, Math.floor(height / 6))
  for (const right of [false, true]) for (const low of [false, true]) {
    const x = (i: number) => right ? width - 1 - i : i
    const y = (i: number) => low ? height - 1 - i : coverTop - 1 + i
    for (let i = 0; i < arm; i++) for (let j = 0; j < 4; j++) {
      const color = i === arm - 1 || j === 3 ? goldShade : (i + j) % 7 < 2 ? goldLight : gold
      dot(x(j), y(i), color)
      // The upper arm would cover the sheet, so only the lower corners wrap underneath.
      if (low) dot(x(i), y(j), color)
    }
    for (let i = 0; i <= arm; i++) dot(x(4), y(i), ink)
    dot(x(0), y(0), ink)
  }
  flush()
}

interface Frame { from: number; to: number; lift: number; curl: number; skew: number; landed?: boolean }
// Page edges relative to the spine: 1 is the outer edge of the page being lifted, -1 the opposite one.
const frames: Frame[] = [
  { from: 0, to: 1, lift: 0, curl: 0, skew: 0 },
  { from: 0.01, to: 0.99, lift: 0.03, curl: 0.06, skew: 0.01 },
  { from: -0.02, to: 0.96, lift: 0.04, curl: 0.08, skew: 0.02 },
  { from: -0.13, to: 0.82, lift: 0.04, curl: 0.1, skew: 0.04 },
  { from: -0.24, to: 0.62, lift: 0.04, curl: 0.11, skew: 0.05 },
  { from: -0.38, to: 0.12, lift: 0.05, curl: 0.14, skew: 0.06 },
  { from: -0.57, to: 0, lift: 0.05, curl: 0.08, skew: 0.05, landed: true },
  { from: -0.8, to: 0, lift: 0.03, curl: 0.05, skew: 0.02, landed: true },
  { from: -0.94, to: 0, lift: 0.01, curl: 0.02, skew: 0, landed: true },
]
export const turnFrames = frames.length

export interface LeafPose { face: 'front' | 'behind'; left: number; top: number; width: number; height: number; transform: string; clipPath: string }

/** Places the page content on the turning sheet, in grid pixels relative to the book. */
export function leafPose(width: number, height: number, index: number, spread: boolean, mirror: boolean, pixel: number): LeafPose {
  const { spine, pageWidth } = sheetShape(width, height, spread)
  const { from, to, lift, curl, skew, landed } = frames[index]
  const [start, end] = mirror ? [-to, -from] : [from, to]
  const lean = (mirror ? -1 : 1) * skew * (landed ? 0.5 : 0.65) * pageWidth / height
  const rise = Math.round(Math.min(turnHeadroom + 4, lift * height) * 0.7)
  // Keep the content off the curled lower edge, which shows the back of the paper.
  const edge = Array.from({ length: 13 }, (_, i) => {
    const u = i / 12
    const under = curl * height * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * u))
    return `${100 * (mirror ? 1 - u : u)}% ${(height - bottom - 2 + rise - under) * pixel}px`
  })
  return {
    face: landed ? 'behind' : 'front', left: spine, top: 0, width: pageWidth, height,
    transform: `translate(${Math.round(start * pageWidth) * pixel}px, ${-rise * pixel}px) skewX(${-Math.atan(lean)}rad) scaleX(${end - start})`,
    clipPath: `polygon(${mirror ? '100% 0, 0 0' : '0 0, 100% 0'}, ${edge.reverse().join(', ')})`,
  }
}

/** Draws one frame on a canvas that is `turnHeadroom` rows taller than the book. */
export function drawTurn(context: CanvasRenderingContext2D, width: number, canvasHeight: number, index: number, spread: boolean, mirror: boolean) {
  const { dot, flush } = painter(context, width, canvasHeight)
  const height = canvasHeight - turnHeadroom
  const { spine, pageWidth, upper, lower } = sheetShape(width, height, spread)
  const { from, to, lift, curl, skew, landed } = frames[index]
  const rise = Math.min(turnHeadroom + 4, lift * height)
  const put = (x: number, y: number, color: RGB) => {
    if (x >= side - 1 && x <= width - side) dot(mirror ? 2 * spine - x : x, y + turnHeadroom, color)
  }
  for (let y = -turnHeadroom; y < height; y++) {
    const lean = (1 - y / height) * skew * pageWidth
    const left = Math.round(spine + from * pageWidth + lean * (landed ? 1 : 0.3))
    const torn = noise(y * 13) < 0.05 ? 2 : noise(Math.floor(y / 6)) > 0.6 ? 1 : 0
    const right = Math.round(spine + to * pageWidth + (landed ? 0 : lean)) - (landed || !index ? 0 : torn)
    for (let x = left; x <= right; x++) {
      const u = (x - left) / Math.max(1, right - left)
      const wave = Math.sin(Math.PI * (landed ? 0.25 + 0.75 * u : 0.15 + 0.7 * u))
      const first = Math.round(upper(x) - rise * wave)
      const last = lower(x)
      if (y < first || y > last) continue
      const under = Math.round(curl * height * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * u)))
      const outline = y === first || y === last || x === left || x === right && !landed || y === last - under && under > 1
      const shaded = y > last - under || landed && x > spine - 4 || landed && x < left + 3 && index < 8
      put(x, y, outline ? ink : shaded ? paperShade : paper)
    }
  }
  flush()
}
