import { randomUUID } from 'node:crypto'
import { mkdir, open, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Router, type RequestHandler } from 'express'
import multer from 'multer'
import sharp from 'sharp'
import { getDb } from './db.js'
import { canReadDecision, decisionAccess } from './decision-access.js'
import { fail, requireUser } from './session.js'

const uploadDir = fileURLToPath(new URL('../uploads/', import.meta.url))
const maxBytes = 5 * 1024 * 1024
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 0, fileSize: maxBytes },
}).single('file')

const receiveFile: RequestHandler = (req, res, next) => {
  upload(req, res, error => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return fail(res, 413, 'IMAGE_TOO_LARGE', '이미지는 5 MiB 이하만 업로드할 수 있습니다.')
    }
    if (error || !req.file) {
      return fail(res, 400, 'INVALID_REQUEST', 'file 필드에 이미지 한 장을 첨부해 주세요.')
    }
    next()
  })
}

async function encodeImage(input: Buffer) {
  // Ignore client filenames and MIME types. Reject non-raster input before decoding.
  const header = input.subarray(0, 12)
  const supported = header.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    || header.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    || (header.toString('latin1', 0, 4) === 'RIFF' && header.toString('latin1', 8) === 'WEBP')
  if (!supported) return null

  const image = sharp(input, { limitInputPixels: 25_000_000 })
  const { format, pages } = await image.metadata()
  if (!['jpeg', 'png', 'webp'].includes(format) || (pages ?? 1) !== 1) return null
  return image.autoOrient()
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 }).toBuffer()
}

export function imageRouter(root = uploadDir) {
  const router = Router()
  router.use(requireUser)

  router.post('/', receiveFile, async (req, res) => {
    const data = await encodeImage(req.file!.buffer).catch(() => null)
    if (!data) return fail(res, 415, 'UNSUPPORTED_IMAGE', '지원하지 않는 이미지 형식입니다.')

    const filename = randomUUID() + '.webp'
    const path = join(root, filename)
    await mkdir(root, { recursive: true, mode: 0o700 })
    const file = await open(path, 'wx', 0o600)
    let image
    try {
      try {
        await file.writeFile(data)
      } finally {
        await file.close()
      }
      image = await getDb().image.create({
        data: { uploaderId: res.locals.user.id, storageKey: filename },
        select: { id: true },
      })
    } catch (error) {
      await unlink(path)
      throw error
    }
    res.status(201).json({ id: image.id, url: `/api/images/${image.id}` })
  })

  router.get('/:id', async (req, res, next) => {
    const { id } = req.params
    const missing = () => fail(res, 404, 'NOT_FOUND', '이미지를 찾을 수 없습니다.')
    if (!/^[1-9]\d*$/.test(id) || Number(id) > 0xffffffff) {
      return fail(res, 400, 'INVALID_REQUEST', '이미지 ID를 확인해 주세요.')
    }
    const userId: number = res.locals.user.id
    const now = new Date()
    const image = await getDb().image.findUnique({
      where: { id: Number(id) },
      select: { storageKey: true, uploaderId: true, decision: { select: decisionAccess(userId, now) } },
    })
    if (!image) return missing()
    const allowed = image.decision
      ? canReadDecision(image.decision, userId, now)
      : image.uploaderId === userId
    if (!allowed) return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')

    res.set('X-Content-Type-Options', 'nosniff')
    if (!/^[0-9a-f-]{36}\.webp$/.test(image.storageKey)) return missing()
    res.sendFile(image.storageKey, { root, cacheControl: false }, error => {
      if (!error) return
      if (!res.headersSent && 'code' in error && error.code === 'ENOENT') return missing()
      next(error)
    })
  })
  return router
}
