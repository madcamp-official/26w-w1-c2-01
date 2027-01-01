import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { getDb } from '../src/db.js'
import { digest, randomToken } from '../src/session.js'

const api = request(createApp())
const base = '/api/decisions'

test('jury workflow, results, activity and notifications with MySQL', async t => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/)
  const db = getDb()
  const authorToken = randomToken()
  const jurorToken = randomToken()
  const expiresAt = new Date(Date.now() + 3_600_000)
  const author = await db.user.create({ data: {
    googleSub: randomUUID(), username: 'a_' + randomUUID().slice(0, 8),
    sessions: { create: { accessTokenHash: digest(authorToken), expiresAt } },
  }, select: { id: true } })
  const juror = await db.user.create({ data: {
    googleSub: randomUUID(), username: 'j_' + randomUUID().slice(0, 8),
    sessions: { create: { accessTokenHash: digest(jurorToken), expiresAt } },
  }, select: { id: true } })
  const authorCookie = `accessToken=${authorToken}`
  const jurorCookie = `accessToken=${jurorToken}`
  let decisionId: number | undefined
  t.after(async () => {
    try {
      if (decisionId) {
        await db.notification.deleteMany({ where: { decisionId } })
        await db.vote.deleteMany({ where: { decisionId } })
        await db.option.deleteMany({ where: { decisionId } })
        await db.matching.deleteMany({ where: { decisionId } })
        await db.decision.deleteMany({ where: { id: decisionId } })
      }
      await db.session.deleteMany({ where: { userId: { in: [author.id, juror.id] } } })
      await db.user.deleteMany({ where: { id: { in: [author.id, juror.id] } } })
    } finally { await db.$disconnect() }
  })

  const created = await api.post(base).set('Cookie', authorCookie).send({
    title: '주말 계획', description: '무엇을 할지 골라 주세요.',
    options: ['전시 관람', '영화 보기'], allowSuggestion: true, jurySize: 1,
    closesAt: new Date(Date.now() + 1_800_000).toISOString(),
  }).expect(201)
  decisionId = created.body.id
  assert.equal(created.body.status, 'WAITING')

  const matching = await api.post('/api/matching').set('Cookie', jurorCookie).expect(201)
  assert.equal(matching.body.decisionId, decisionId)
  assert.equal(matching.body.canSuggest, true)
  assert.equal(matching.body.canVote, false)

  const suggestion = await api.post(`${base}/${decisionId}/suggestion`).set('Cookie', jurorCookie)
    .send({ text: '북카페 가기' }).expect(201)
  assert.equal(suggestion.body.status, 'VOTING')
  const wildcardOption = suggestion.body.options.find((option: { text: string }) => option.text === '북카페 가기')
  assert.ok(wildcardOption)

  const vote = await api.post(`${base}/${decisionId}/votes`).set('Cookie', jurorCookie)
    .send({ optionId: wildcardOption.id, reason: '조용히 쉴 수 있어요.' }).expect(201)
  assert.deepEqual(vote.body, { myOptionId: wildcardOption.id, status: 'CLOSED', voteCount: 1 })
  const duplicate = await api.post(`${base}/${decisionId}/votes`).set('Cookie', jurorCookie)
    .send({ optionId: wildcardOption.id }).expect(410)
  assert.equal(duplicate.body.error.code, 'DECISION_CLOSED')

  const result = await api.get(`${base}/${decisionId}/result`).set('Cookie', jurorCookie).expect(200)
  assert.equal(result.body.verdict, 'SINGLE')
  assert.deepEqual(result.body.winnerOptionIds, [wildcardOption.id])
  assert.deepEqual(result.body.badges.sort(), ['UNANIMOUS', 'WILDCARD_WIN'].sort())
  assert.deepEqual(result.body.tally.find((item: { optionId: number }) => item.optionId === wildcardOption.id), {
    optionId: wildcardOption.id, votes: 1, reasons: ['조용히 쉴 수 있어요.'],
  })

  const history = await api.get('/api/users/me/votes').set('Cookie', jurorCookie).expect(200)
  assert.equal(history.body.items[0].decisionId, decisionId)
  assert.deepEqual(history.body.items[0].badges.sort(), ['UNANIMOUS', 'WILDCARD_WIN'].sort())
  const notifications = await api.get('/api/notifications').set('Cookie', jurorCookie).expect(200)
  assert.deepEqual(notifications.body.items.map((item: { type: string }) => item.type).sort(), ['suggestion:won', 'vote:completed'])
  await api.get('/api/notifications/unread-count').set('Cookie', jurorCookie).expect(200, { unreadCount: 2 })
  for (const item of notifications.body.items) {
    await api.patch(`/api/notifications/${item.notificationId}/read`).set('Cookie', jurorCookie).expect(204)
  }
  await api.get('/api/notifications/unread-count').set('Cookie', jurorCookie).expect(200, { unreadCount: 0 })
  await api.patch('/api/notifications/read-all').set('Cookie', authorCookie).expect(204)
})
