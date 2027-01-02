import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { getDb } from '../src/db.js'
import { digest, randomToken } from '../src/session.js'

const base = '/api/decisions'
const mine = '/api/users/me/decisions'

test('decision API with MySQL', async t => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/)
  const db = getDb()
  const api = request(createApp())
  const users: number[] = []
  const future = new Date(Date.now() + 3600000)
  const past = new Date(Date.now() - 3600000)
  const data = {
    title: '주말 계획', description: '혼자 쉬고 싶어요.', category: 'LEISURE',
    options: [' 독서 ', '영화'], closesAt: future.toISOString(),
  }

  t.after(async () => {
    const userId = { in: users }
    try {
      await db.$transaction([
        db.vote.deleteMany({ where: { userId } }),
        db.option.deleteMany({ where: { decision: { authorId: userId } } }),
        db.matching.deleteMany({ where: { userId } }),
        db.image.deleteMany({ where: { uploaderId: userId } }),
        db.decision.deleteMany({ where: { authorId: userId } }),
        db.session.deleteMany({ where: { userId } }),
        db.user.deleteMany({ where: { id: userId } }),
      ])
    } finally {
      await db.$disconnect()
    }
  })

  async function account() {
    const token = randomToken()
    const { id } = await db.user.create({
      data: {
        googleSub: randomUUID(), username: 'd_' + randomUUID().slice(0, 8),
        sessions: { create: { accessTokenHash: digest(token), expiresAt: future } },
      },
    })
    users.push(id)
    return { id, cookie: 'accessToken=' + token }
  }

  const author = await account()
  const juror = await account()
  const other = await account()
  const register = (payload: object) => api.post(base).set('Cookie', author.cookie).send(payload)
  const image = (uploaderId: number) => db.image.create({
    data: { uploaderId, storageKey: '/uploads/' + randomUUID() + '.jpg' },
  })

  await t.test('requires a session and validates inputs', async () => {
    for (const path of [mine, base + '/1/status']) await api.get(path).expect(401)
    await api.get(base).expect(200)
    await api.get(base + '?status=VOTING').expect(401)
    await api.post(base).send(data).expect(401)
    for (const change of [
      { title: ' ' }, { category: 'UNKNOWN' }, { description: '' }, { jurySize: -1 },
      { closesAt: past.toISOString() }, { closesAt: 'invalid' }, { imageIds: [1, 1] },
    ]) await register({ ...data, ...change }).expect(400)
    for (const options of [['a'], ['a', ' a '], ['a', 'A'], ['a', ' ']]) {
      const invalid = await register({ ...data, options }).expect(400)
      assert.equal(invalid.body.error.code, 'INVALID_OPTIONS')
    }
    for (const url of ['/abc', '?status=bad', '?limit=101', '?cursor=-1']) {
      await api.get(base + url).set('Cookie', author.cookie).expect(400)
    }
    assert.equal(await db.decision.count({ where: { authorId: author.id } }), 0)
  })

  const one = await image(author.id)
  const two = await image(author.id)
  const foreign = await image(other.id)
  await t.test('invalid attachment rolls back all writes', async () => {
    const result = await register({ ...data, imageIds: [one.id, foreign.id] }).expect(400)
    assert.equal(result.body.error.code, 'INVALID_IMAGE')
    assert.equal(await db.decision.count({ where: { authorId: author.id } }), 0)
    assert.equal((await db.image.findUniqueOrThrow({ where: { id: one.id } })).decisionId, null)
  })

  const first = await register({ ...data, imageIds: [two.id, one.id] }).expect(201)
  assert.equal(first.body.status, 'VOTING')
  const firstUrl = base + '/' + first.body.id
  await t.test('preserves display order, defaults and ownership', async () => {
    const { body } = await api.get(firstUrl).set('Cookie', author.cookie).expect(200)
    assert.equal(body.jurySize, 3)
    assert.equal(body.category, 'LEISURE')
    assert.equal(typeof body.createdAt, 'string')
    assert.ok(body.createdAt)
    assert.equal(body.closesAt, data.closesAt)
    assert.deepEqual(body.imageUrls, [`/api/images/${two.id}`, `/api/images/${one.id}`])
    assert.deepEqual(body.options.map((x: { text: string }) => x.text), ['독서', '영화'])
    assert.equal(body.myOptionId, null)
    assert.equal(body.voteCount, 0)
    await register({ ...data, imageIds: [one.id] }).expect(400)
    await api.get(firstUrl).expect(401)
    await api.get(firstUrl).set('Cookie', other.cookie).expect(403)
    await api.get(base + '/4294967295').set('Cookie', other.cookie).expect(404)
  })

  const second = await register({ ...data, jurySize: 5 }).expect(201)
  assert.equal(second.body.status, 'VOTING')
  const decisionId: number = second.body.id
  const url = base + '/' + decisionId
  await t.test('lists anonymous summaries, paginates and filters by author and status', async () => {
    const page = await api.get(mine + '?limit=1').set('Cookie', author.cookie).expect(200)
    assert.equal(page.body.nextCursor, String(decisionId))
    assert.equal(page.body.items[0].jurySize, 5)
    const next = await api.get(mine).query({ cursor: page.body.nextCursor }).set('Cookie', author.cookie)
    assert.deepEqual(next.body.items.map((x: { id: number }) => x.id), [first.body.id])
    assert.equal(next.body.nextCursor, null)
    await api.get(mine).set('Cookie', other.cookie).expect(200, { items: [], nextCursor: null })
    const all = await api.get(base + '?status=VOTING').set('Cookie', other.cookie).expect(200)
    const row = all.body.items.find((item: { id: number }) => item.id === decisionId)
    assert.deepEqual(Object.keys(row).sort(), ['category', 'closesAt', 'createdAt', 'id', 'isLiked', 'jurySize', 'likeCount', 'status', 'title', 'voteCount'])
    assert.ok(all.body.items.every((x: { status: string }) => x.status === 'VOTING'))
  })

  await t.test('hides other ballots and denies access after assignment expiry', async () => {
    const matching = await db.matching.create({
      data: { decisionId, userId: juror.id, status: 'ACTIVE', expiresAt: future },
    })
    const { body } = await api.get(url).set('Cookie', juror.cookie).expect(200)
    const optionId = body.options[0].id
    await db.matching.update({ where: { id: matching.id }, data: { expiresAt: past } })
    await api.get(url).set('Cookie', juror.cookie).expect(403)
    await db.matching.update({ where: { id: matching.id }, data: { status: 'VOTED' } })
    await db.vote.create({
      data: { decisionId, userId: juror.id, optionId, matchingId: matching.id, reason: 'private' },
    })
    const ownerView = await api.get(url).set('Cookie', author.cookie).expect(200)
    assert.equal(ownerView.body.voteCount, 1)
    assert.equal(ownerView.body.myOptionId, null)
    assert.deepEqual(Object.keys(ownerView.body.options[0]).sort(), ['id', 'text'])
    assert.ok(!ownerView.text.includes('private'))
    const voterView = await api.get(url).set('Cookie', juror.cookie).expect(200)
    assert.equal(voterView.body.myOptionId, optionId)
    const status = await api.get(url + '/status').set('Cookie', juror.cookie).expect(200)
    assert.deepEqual(status.body, {
      status: 'VOTING', voteCount: 1, jurySize: 5, closesAt: data.closesAt, hasVoted: true,
    })
  })

  await t.test('an expired assignment cannot access detail', async () => {
    await db.matching.create({
      data: {
        decisionId: first.body.id, userId: other.id, status: 'EXPIRED',
        expiresAt: past,
      },
    })
    await api.get(firstUrl).expect(401)
    await api.get(firstUrl).set('Cookie', other.cookie).expect(403)
  })

  await t.test('applies the deadline consistently before verdict processing', async () => {
    await db.decision.update({ where: { id: decisionId }, data: { closesAt: past } })
    for (const path of [url, url + '/status']) {
      const r = await api.get(path).set('Cookie', author.cookie).expect(200)
      assert.equal(r.body.status, 'CLOSED')
    }
    const guest = await api.get(base).expect(200)
    assert.deepEqual(guest.body.items.map((item: { id: number }) => item.id), [decisionId])
    const detail = await api.get(url).expect(200)
    assert.equal(detail.body.myOptionId, null)
    const closed = await api.get(mine + '?status=CLOSED').set('Cookie', author.cookie).expect(200)
    assert.equal(closed.body.items[0].id, decisionId)
    const open = await api.get(mine + '?status=VOTING').set('Cookie', author.cookie).expect(200)
    assert.deepEqual(open.body.items.map((item: { id: number }) => item.id), [first.body.id])
  })

  await t.test('concurrent registrations cannot claim the same image twice', async () => {
    const attachment = await image(author.id)
    const payload = { ...data, imageIds: [attachment.id] }
    const results = await Promise.all([register(payload), register(payload)])
    assert.deepEqual(results.map(result => result.status).sort(), [201, 400])
    assert.equal(results.find(r => r.status === 400)?.body.error.code, 'INVALID_IMAGE')
    assert.equal(await db.decision.count({ where: { authorId: author.id } }), 3)
  })
})
