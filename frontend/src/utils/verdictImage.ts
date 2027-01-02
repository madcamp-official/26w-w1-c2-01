import type { FinalResult } from '../types/result'
import { drawBook } from './pixelBook'

// Layout units. The notebook uses the same 3-unit pixel grid as the page.
const width = 720
const pixel = 3
const margin = 24
const left = margin + 20 * pixel
const inner = width - 2 * left
const scale = 2
const body = '"Plex KR", "Malgun Gothic", sans-serif'
const display = '"Galmuri11", "Malgun Gothic", sans-serif'
const ink = '#182333'
const brown = '#5f343c'
const burgundy = '#8a1f45'

function newCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  return { canvas, context }
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image failed to load'))
    image.src = url
  })
}

/** Breaks text at spaces, or inside words that are wider than the line. */
function wrap(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const fits = (value: string) => context.measureText(value).width <= maxWidth
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    let line = ''
    for (const part of paragraph.split(/(?<=\s)/)) {
      if (fits(line + part.trimEnd())) { line += part; continue }
      if (line) lines.push(line.trimEnd())
      line = ''
      for (const letter of part) {
        if (!fits(line + letter)) { lines.push(line); line = '' }
        line += letter
      }
    }
    lines.push(line.trimEnd())
  }
  if (lines.length <= maxLines) return lines
  const last = [...lines[maxLines - 1]]
  while (last.length && !fits(last.join('') + '…')) last.pop()
  return [...lines.slice(0, maxLines - 1), last.join('') + '…']
}

/**
 * Renders the verdict as a PNG. The viewer's own vote and badges are left out,
 * because the picture is meant for other people.
 */
export async function renderVerdict(data: FinalResult, caseName: string) {
  const sample = '결정청 판결문 0123 Aa'
  await Promise.all([`400 18px "Plex KR"`, `700 18px "Plex KR"`, `700 44px "Galmuri11"`].map(font => document.fonts.load(font, sample)))
  const photo = data.imageUrl ? await loadImage(data.imageUrl) : undefined

  // Measure first: each block records how to draw itself once the height is known.
  const { context: ruler } = newCanvas(1, 1)
  const draws: ((context: CanvasRenderingContext2D) => void)[] = []
  let y = margin + 24 * pixel
  function text(value: string, size: number, options: { font?: string; weight?: number; color?: string; center?: boolean; indent?: number; right?: number; lines?: number } = {}) {
    const { font = body, weight = 400, color = ink, center, indent = 0, right = 0, lines = 40 } = options
    const style = `${weight} ${size}px ${font}`
    ruler.font = style
    for (const line of wrap(ruler, value, inner - indent - right, lines)) {
      const baseline = y + size
      draws.push(context => {
        context.font = style
        context.fillStyle = color
        context.textAlign = center ? 'center' : 'left'
        context.fillText(line, center ? width / 2 : left + indent, baseline)
      })
      y += Math.round(size * 1.5)
    }
  }
  function box(x: number, top: number, w: number, h: number, color: string) {
    draws.push(context => { context.fillStyle = color; context.fillRect(x, top, w, h) })
  }
  function rule(dashed: boolean) {
    y += 12
    if (dashed) for (let x = left; x < left + inner; x += 15) box(x, y, 9, 3, brown)
    else { box(left, y, inner, 3, brown); box(left, y + 6, inner, 3, brown) }
    y += 27
  }

  text('최종 판결문', 44, { font: display, weight: 700, center: true })
  rule(false)
  text(caseName, 17, { color: brown })
  y += 15
  text(data.title, 32, { weight: 700, center: true })
  y += 6
  const winners = data.options.filter(option => data.winnerOptionIds.includes(option.id))
  text(winners.map(option => option.label).join(' · ') || '추천 결과가 없습니다', 42, { weight: 700, color: burgundy, center: true })
  rule(true)

  if (photo) {
    const ratio = Math.min((inner - 6) / photo.naturalWidth, 360 / photo.naturalHeight)
    const w = Math.round(photo.naturalWidth * ratio)
    const h = Math.round(photo.naturalHeight * ratio)
    const top = y
    box(left, top, inner, h + 6, '#2b1628')
    box(left + 3, top + 3, inner - 6, h, '#e3bf92')
    draws.push(context => context.drawImage(photo, Math.round((width - w) / 2), top + 3, w, h))
    y += h + 27
  }
  text(data.description, 19, { lines: 30 })
  y += 24

  text(`전체 투표 ${data.totalVotes}명`, 19, { weight: 700 })
  y += 9
  for (const option of data.options) {
    const winner = data.winnerOptionIds.includes(option.id)
    const baseline = y + 19
    draws.push(context => {
      context.font = `700 19px ${body}`
      context.fillStyle = ink
      context.textAlign = 'right'
      context.fillText(`${option.votes}표`, left + inner, baseline)
    })
    text(option.label + (winner ? ' · 최종 추천' : ''), 19, { weight: winner ? 700 : 400, right: 72, lines: 3 })
    box(left, y, inner, 18, '#2b1628')
    box(left + 3, y + 3, inner - 6, 12, '#e3bf92')
    const filled = data.validVotes ? Math.round((inner - 6) * option.votes / data.validVotes / pixel) * pixel : 0
    box(left + 3, y + 3, filled, 12, winner ? '#f0b13c' : brown)
    if (winner) box(left + 3, y + 12, filled, 3, '#d9731f')
    y += 36
  }

  if (data.options.some(option => option.reasons.length)) {
    y += 9
    text('익명 추천 사유', 19, { weight: 700 })
    for (const option of data.options.filter(item => item.reasons.length)) {
      y += 6
      text(option.label, 18, { weight: 700, color: brown, lines: 3 })
      for (const reason of option.reasons) {
        box(left + 6, y + 9, 6, 6, burgundy)
        text(reason, 18, { indent: 24, lines: 6 })
      }
    }
  }
  y += 24
  text('결정청', 24, { font: display, weight: 700, color: burgundy, center: true })

  // Round the notebook to whole grid pixels, so its art stays crisp.
  const rows = Math.ceil((y + 20 * pixel - margin) / pixel)
  const columns = (width - 2 * margin) / pixel
  const height = rows * pixel + 2 * margin
  const { canvas: book, context: bookContext } = newCanvas(columns, rows)
  drawBook(bookContext, columns, rows, false)
  const { canvas, context } = newCanvas(width * scale, height * scale)
  context.scale(scale, scale)
  context.fillStyle = '#182333'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingEnabled = false
  context.drawImage(book, margin, margin, columns * pixel, rows * pixel)
  context.imageSmoothingEnabled = true
  for (const draw of draws) draw(context)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png'))
}
