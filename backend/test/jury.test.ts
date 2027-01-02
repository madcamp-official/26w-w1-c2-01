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
    options: ['전시 관람', '영화 보기'], jurySize: 1,
    closesAt: new Date(Date.now() + 1_800_000).toISOString(),
  }).expect(201)
  decisionId = created.body.id
  assert.equal(created.body.status, 'VOTING')

  const matching = await api.post('/api/matching').set('Cookie', jurorCookie).expect(201)
  assert.equal(matching.body.decisionId, decisionId)
  assert.equal(matching.body.canVote, true)
  const detail = await api.get(`${base}/${decisionId}`).set('Cookie', jurorCookie).expect(200)
  assert.equal(detail.body.options.length, 2)
  const option = detail.body.options[0]
  const likePath = base + '/' + decisionId + '/like'
  await api.put(likePath).expect(401)
  await api.put(likePath).set('Cookie', jurorCookie).expect(409)


  const vote = await api.post(`${base}/${decisionId}/votes`).set('Cookie', jurorCookie)
    .send({ optionId: option.id, reason: '조용히 쉴 수 있어요.' }).expect(201)
  assert.deepEqual(vote.body, { myOptionId: option.id, status: 'CLOSED', voteCount: 1 })
  const duplicate = await api.post(`${base}/${decisionId}/votes`).set('Cookie', jurorCookie)
    .send({ optionId: option.id }).expect(410)
  assert.equal(duplicate.body.error.code, 'DECISION_CLOSED')

  const like = () => api.put(likePath).set('Cookie', jurorCookie).expect(200, { likeCount: 1, isLiked: true })
  await Promise.all([like(), like()])
  const publicResult = await api.get(`${base}/${decisionId}/result`).expect(200)
  assert.equal(publicResult.body.likeCount, 1)
  assert.equal(publicResult.body.isLiked, false)
  assert.equal(publicResult.body.myOptionId, null)
  assert.deepEqual(publicResult.body.badges, [])
  const result = await api.get(`${base}/${decisionId}/result`).set('Cookie', jurorCookie).expect(200)
  assert.equal(result.body.isLiked, true)
  assert.equal((await api.get(base).set('Cookie', jurorCookie)).body.items[0].isLiked, true)
  assert.equal((await api.get(base + '/' + decisionId)).body.likeCount, 1)
  for (let i = 0; i < 2; i++) {
    await api.delete(likePath).set('Cookie', jurorCookie).expect(200, { likeCount: 0, isLiked: false })
  }
  assert.equal(result.body.verdict, 'SINGLE')
  assert.deepEqual(result.body.winnerOptionIds, [option.id])
  assert.deepEqual(result.body.badges.sort(), ['UNANIMOUS'].sort())
  assert.deepEqual(result.body.tally.find((item: { optionId: number }) => item.optionId === option.id), {
    optionId: option.id, votes: 1, reasons: ['조용히 쉴 수 있어요.'],
  })

  const history = await api.get('/api/users/me/votes').set('Cookie', jurorCookie).expect(200)
  assert.equal(history.body.items[0].decisionId, decisionId)
  assert.deepEqual(history.body.items[0].badges.sort(), ['UNANIMOUS'].sort())
  const notifications = await api.get('/api/notifications').set('Cookie', jurorCookie).expect(200)
  assert.deepEqual(notifications.body.items.map((item: { type: string }) => item.type).sort(), ['vote:completed'])
  await api.get('/api/notifications/unread-count').set('Cookie', jurorCookie).expect(200, { unreadCount: 1 })
  for (const item of notifications.body.items) {
    await api.patch(`/api/notifications/${item.notificationId}/read`).set('Cookie', jurorCookie).expect(204)
  }
  await api.get('/api/notifications/unread-count').set('Cookie', jurorCookie).expect(200, { unreadCount: 0 })
  await api.patch('/api/notifications/read-all').set('Cookie', authorCookie).expect(204)
})

test('concurrent matching, duplicate ballots, casting vote and deadline', async t => {
  assert.match(new URL(process.env.DATABASE_URL!).pathname, /_test$/)
  const db = getDb()
  const ids: number[] = []
  const cookies: string[] = []
  const expiresAt = new Date(Date.now() + 600000)
  t.after(async () => {
    const userId = { in: ids }
    await db.notification.deleteMany({ where: { userId } })
    await db.vote.deleteMany({ where: { userId } })
    await db.option.deleteMany({ where: { decision: { authorId: userId } } })
    await db.matching.deleteMany({ where: { userId } })
    await db.decision.deleteMany({ where: { authorId: userId } })
    await db.session.deleteMany({ where: { userId } })
    await db.user.deleteMany({ where: { id: userId } })
    await db.$disconnect()
  })
  for (let i = 0; i < 5; i++) {
    const token = randomToken()
    const user = await db.user.create({ data: { googleSub: randomUUID(),
      sessions: { create: { accessTokenHash: digest(token), expiresAt } } } })
    ids.push(user.id)
    cookies.push('accessToken=' + token)
  }
  async function create() {
    const result = await api.post(base).set('Cookie', cookies[0]).send({
      title: 'vote', description: 'pick', options: ['A','B'],
      closesAt: expiresAt.toISOString(),
    }).expect(201)
    return result.body.id as number
  }
  const first = await create()
  const match = (cookie: string) => api.post('/api/matching').set('Cookie', cookie)
  const assignments = await Promise.all(cookies.slice(1).map(match))
  assert.deepEqual(assignments.map(r => r.status).sort(), [201,201,201,204])
  const [last, a, b] = assignments.map((r,i) => ({ ...r.body, cookie: cookies[i+1] }))
    .filter(r => r.id).sort((x,y) => x.id-y.id)
  const path = base + '/' + first
  const [one,two] = (await api.get(path).set('Cookie', cookies[0]).expect(200)).body.options
  const vote = (cookie: string, optionId: number) => api.post(path + '/votes').set('Cookie',cookie).send({optionId})
  const pair = await Promise.all([vote(a.cookie,one.id),vote(a.cookie,one.id)])
  assert.deepEqual(pair.map(r => r.status).sort(), [201,409])
  assert.equal(pair.find(r => r.status === 409)?.body.error.code, 'ALREADY_VOTED')
  await vote(b.cookie,two.id).expect(201)
  await vote(last.cookie,one.id).expect(201)
  for (const [person,expected] of [[last,['CASTING_VOTE']], [a,[]], [b,['MINORITY']]]) {
    const result = await api.get(path+'/result').set('Cookie',person.cookie).expect(200)
    const history = await api.get('/api/users/me/votes').set('Cookie',person.cookie).expect(200)
    assert.deepEqual(result.body.badges,expected)
    assert.deepEqual(history.body.items[0].badges,expected)
  }
  const second = await create()
  await match(a.cookie).expect(201)
  const third = await create()
  assert.ok([second, third].includes((await match(b.cookie).expect(201)).body.decisionId))
  await db.decision.update({where:{id:second},data:{closesAt:new Date(Date.now()-1000)}})
  const { finalizeExpiredDecisions } = await import('../src/jury.js')
  await Promise.all([finalizeExpiredDecisions(),finalizeExpiredDecisions()])
  assert.equal(await db.notification.count({where:{decisionId:second}}),1)
  assert.equal((await db.decision.findUniqueOrThrow({where:{id:second}})).verdict,'NO_VOTES')
})
