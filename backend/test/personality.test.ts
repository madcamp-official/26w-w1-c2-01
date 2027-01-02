import { prepareWeights, weigh } from '../src/personality-ai.js'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { getDb } from '../src/db.js'
import { digest, randomToken } from '../src/session.js'

const api = request(createApp())
const base = '/api/users/me/personality'

test('personality uses all votes and keeps profile selection private', async (t) => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/)
  const db = getDb()
  const authorToken = randomToken()
  const jurorToken = randomToken()
  const expiresAt = new Date(Date.now() + 3_600_000)
  const author = await db.user.create({
    data: {
      googleSub: randomUUID(),
      username: 'a_' + randomUUID().slice(0, 8),
      sessions: { create: { accessTokenHash: digest(authorToken), expiresAt } },
    },
    select: { id: true },
  })
  const juror = await db.user.create({
    data: {
      googleSub: randomUUID(),
      username: 'j_' + randomUUID().slice(0, 8),
      sessions: { create: { accessTokenHash: digest(jurorToken), expiresAt } },
    },
    select: { id: true },
  })
  const authorCookie = `accessToken=${authorToken}`
  const jurorCookie = `accessToken=${jurorToken}`
  t.after(async () => {
    const ids = [author.id, juror.id]
    const where = { userId: { in: ids } }
    await db.vote.deleteMany({ where })
    await db.matching.deleteMany({ where })
    await db.option.deleteMany({ where: { decision: { authorId: author.id } } })
    await db.decision.deleteMany({ where: { authorId: author.id } })
    await db.session.deleteMany({ where })
    await db.user.deleteMany({ where: { id: { in: ids } } })
    await db.$disconnect()
  })
  async function vote() {
    const d = await db.decision.create({
      data: {
        authorId: author.id,
        title: '주말',
        description: '비공개',
        status: 'VOTING',
        closesAt: expiresAt,
        options: {
          create: [
            { text: '혼자 독서', position: 1 },
            { text: '모임', position: 2 },
          ],
        },
      },
      include: { options: { orderBy: { position: 'asc' } } },
    })
    const data = { userId: juror.id, decisionId: d.id }
    const m = await db.matching.create({ data: { ...data, status: 'VOTED', expiresAt } })
    await db.vote.create({ data: { ...data, matchingId: m.id, optionId: d.options[0].id, reason: '비밀' } })
  }
  process.env.GEMINI_API_KEY = 'test'
  const payloads: string[] = []
  let invalid: number | null = null
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (JSON.parse(String(init.body)).generationConfig.responseSchema.type === 'ARRAY') {
      const text = JSON.stringify([
        { E: invalid ?? -10, S: -5, T: 6, J: 10 },
        { E: 10, S: 0, T: 0, J: -10 },
      ])
      return Response.json({ candidates: [{ content: { parts: [{ text }] } }] })
    }
    payloads.push(String(init.body))
    if (payloads.length === 1) return new Response(null, { status: 429 })
    const text = JSON.stringify({
      scores: { E: 25, S: 25, T: 80, J: 60 },
      description: '설명',
      traits: ['가', '나', '다'],
    })
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] })
  })
  const analyze = () => api.post(base).set('Cookie', jurorCookie).send({ consent: true })
  const profile = base + '/profile'
  await api.get(base).expect(401)
  await api.post(base).set('Cookie', jurorCookie).send({}).expect(400)
  for (let i = 0; i < 14; i++) await vote()
  await analyze().expect(409)
  assert.equal(payloads.length, 0)
  await vote()
  const pending = await analyze().expect(409)
  assert.equal(pending.body.error.code, 'WEIGHTS_PENDING')
  for (invalid of [-11, 11, 0.5])
    await assert.rejects(weigh('ETC', ['a', 'b']), { code: 'AI_INVALID_RESPONSE' })
  invalid = null
  for (let i = 0; i < 15; i++) await prepareWeights()
  await analyze().expect(429)
  const results = await Promise.all([analyze(), analyze()])
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
  const first = results.find((r) => r.status === 201)!.body
  assert.deepEqual(first.scores, { E: 0, S: 25, T: 80, J: 100 })
  assert.equal(first.mbti, 'INTJ')
  assert.doesNotMatch(payloads[1], /비밀|독서|비공개/)
  const body = { analysisId: first.id }
  await api.put(profile).set('Cookie', authorCookie).send(body).expect(404)
  await api.put(profile).set('Cookie', jurorCookie).send(body).expect(200, first)
  const status = await api
    .get(base + '/status')
    .set('Cookie', jurorCookie)
    .expect(200)
  assert.equal(status.body.remainingVoteCount, 5)
  for (let i = 0; i < 5; i++) await vote()
  await analyze().expect(409)
  for (let i = 0; i < 5; i++) await prepareWeights()
  const latest = await analyze().expect(201)
  assert.equal(latest.body.voteCount, 20)
  assert.match(JSON.parse(payloads[2]).contents[0].parts[0].text, /"votes":20/)
  await api.get(base).set('Cookie', jurorCookie).expect(200, latest.body)
  await api.get(profile).set('Cookie', jurorCookie).expect(200, first)
  const history = await api
    .get(base + '/history?limit=1')
    .set('Cookie', jurorCookie)
    .expect(200)
  assert.equal(history.body.nextCursor, String(latest.body.id))
  await api.delete(profile).set('Cookie', jurorCookie).expect(204)
})
