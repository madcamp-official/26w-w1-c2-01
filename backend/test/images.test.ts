import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, rm, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { getDb } from '../src/db.js'
import { digest, randomToken } from '../src/session.js'

test('local image storage and ID-based access', async t => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/)
  const root = await mkdtemp(join(tmpdir(), 'jury-images-'))
  const api = request(createApp(undefined, undefined, root))
  const db = getDb()
  const expiresAt = new Date(Date.now() + 3600000)
  const ids: number[] = []
  t.after(async () => {
    const userId = { in: ids }
    try {
      await db.$transaction([
        db.image.deleteMany({ where: { uploaderId: userId } }),
        db.option.deleteMany({ where: { decision: { authorId: userId } } }),
        db.matching.deleteMany({ where: { userId } }),
        db.decision.deleteMany({ where: { authorId: userId } }),
        db.session.deleteMany({ where: { userId } }),
        db.user.deleteMany({ where: { id: userId } }),
      ])
    } finally {
      await db.$disconnect()
      await rm(root, { recursive: true, force: true })
    }
  })
  async function account() {
    const token = randomToken()
    const user = await db.user.create({
      data: {
        googleSub: randomUUID(),
        sessions: { create: { accessTokenHash: digest(token), expiresAt } },
      },
    })
    ids.push(user.id)
    return { cookie: 'accessToken=' + token, id: user.id }
  }
  const owner = await account()
  const other = await account()
  const path = '/api/images'
  const post = () => api.post(path).set('Cookie', owner.cookie)
  const png = await sharp({
    create: { width: 2000, height: 1000, channels: 3, background: '#abcdef' },
  }).png().withMetadata().toBuffer()

  await t.test('rejects unauthenticated, missing, invalid and oversized files', async () => {
    await api.post(path).expect(401)
    await post().expect(400)
    await post().attach('wrong', png, 'photo.png').expect(400)
    await post().attach('file', Buffer.from('<svg/>'), 'photo.png').expect(415)
    await post().attach('file', png.subarray(0, 15), 'broken.png').expect(415)
    await post().attach('file', Buffer.alloc(5 * 1024 * 1024), 'invalid.jpg').expect(415)
    await post().attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), 'big.jpg').expect(413)
    assert.deepEqual(await readdir(root), [])
  })

  const { body } = await post().attach('file', png, 'original.png').expect(201)
  const { id, url } = body
  assert.equal(typeof id, 'number')
  assert.deepEqual(body, { id, url: `/api/images/${id}` })
  const image = await db.image.findUniqueOrThrow({ where: { id } })
  assert.equal(image.uploaderId, owner.id)
  assert.equal(image.decisionId, null)
  assert.deepEqual(await readdir(root), [image.storageKey])

  await t.test('serves only the owner a resized WebP before attachment', async () => {
    await api.get(url).expect(401)
    await api.get(url).set('Cookie', other.cookie).expect(403)
    await api.get(path + '/' + image.storageKey).set('Cookie', owner.cookie).expect(400)
    const result = await api.get(url).set('Cookie', owner.cookie)
      .expect(200).expect('Content-Type', 'image/webp').expect('Cache-Control', 'no-store')
    const meta = await sharp(result.body).metadata()
    assert.equal(meta.format, 'webp')
    assert.equal(meta.width, 1600)
    assert.equal(meta.height, 800)
    assert.equal(meta.exif, undefined)
  })

  await t.test('decision and image share access rules', async () => {
    const decision = await api.post('/api/decisions').set('Cookie', owner.cookie).send({
      title: 'test', description: 'test', options: ['A', 'B'],
      closesAt: expiresAt.toISOString(), imageIds: [id],
    }).expect(201)
    const decisionId = decision.body.id
    await api.get(url).set('Cookie', other.cookie).expect(403)
    const matching = await db.matching.create({
      data: { decisionId, userId: other.id, status: 'ACTIVE', expiresAt },
    })
    const detail = await api.get('/api/decisions/' + decisionId).set('Cookie', other.cookie).expect(200)
    assert.deepEqual(detail.body.imageUrls, [url])
    await api.get(url).set('Cookie', other.cookie).expect(200)
    await db.matching.update({ where: { id: matching.id }, data: { status: 'SKIPPED' } })
    await api.get(url).set('Cookie', other.cookie).expect(403)
    await db.decision.update({ where: { id: decisionId }, data: { closesAt: new Date(0) } })
    await api.get(url).expect(200)
    await unlink(join(root, image.storageKey))
    await api.get(url).set('Cookie', owner.cookie).expect(404)
  })
})
