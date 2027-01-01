import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { getDb } from '../src/db.js'

test('MySQL enforces account, matching, vote and notification constraints', async (t) => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/, 'Use a separate *_test database')
  const db = getDb()
  t.after(() => db.$disconnect())
  await db.$connect()
  const rollback = new Error('Roll back test fixtures')

  await assert.rejects(db.$transaction(async tx => {
    const username = 'jury_' + randomUUID().replaceAll('-', '').slice(0, 12)
    const author = await tx.user.create({ data: { googleSub: randomUUID(), username } })
    await assert.rejects(tx.user.create({
      data: { googleSub: randomUUID(), username: username.toUpperCase() },
    }), { code: 'P2002' })

    const user = await tx.user.create({ data: { googleSub: randomUUID() } })
    const other = await tx.user.create({ data: { googleSub: randomUUID() } })
    const createDecision = () => tx.decision.create({
      data: {
        authorId: author.id, title: '주말 계획', description: '실내 활동',
        allowSuggestion: true, status: 'WAITING', closesAt: new Date(Date.now() + 3600000),
        options: { create: [{ text: '독서', position: 1 }, { text: '영화', position: 2 }] },
      },
      include: { options: true },
    })
    const first = await createDecision()
    const second = await createDecision()
    assert.equal(first.jurySize, 3)
    const assignment = {
      userId: user.id, decisionId: first.id, expiresAt: first.closesAt,
      status: 'ACTIVE', suggestionStatus: 'PENDING',
    } as const
    const job = await tx.matching.create({ data: assignment })
    assert.equal(job.activeUserId, user.id)
    assert.equal(job.suggestionDecisionId, first.id)
    await assert.rejects(tx.matching.create({
      data: { ...assignment, decisionId: second.id },
    }), { code: 'P2002' })
    await tx.matching.update({ where: { id: job.id }, data: { suggestionStatus: 'PASSED' } })
    await assert.rejects(tx.matching.create({
      data: { ...assignment, userId: other.id },
    }), { code: 'P2002' })

    await tx.decision.update({ where: { id: first.id }, data: { status: 'VOTING' } })
    const vote = {
      decisionId: first.id, matchingId: job.id, userId: user.id, optionId: first.options[0].id,
    }
    await assert.rejects(tx.vote.create({
      data: { ...vote, optionId: second.options[0].id },
    }), { code: 'P2003' })
    await assert.rejects(tx.vote.create({
      data: { ...vote, userId: other.id },
    }), { code: 'P2003' })
    await tx.vote.create({ data: vote })
    await assert.rejects(tx.vote.create({ data: vote }), { code: 'P2002' })
    const completed = await tx.matching.update({
      where: { id: job.id }, data: { status: 'VOTED' },
    })
    assert.equal(completed.activeUserId, null)
    await tx.matching.create({ data: { ...assignment, decisionId: second.id } })
    await tx.decision.update({
      where: { id: first.id }, data: { status: 'CLOSED', verdict: 'SINGLE', closedAt: new Date() },
    })
    const notice = { userId: user.id, decisionId: first.id, type: 'VOTE_COMPLETED' } as const
    await tx.notification.create({ data: notice })
    await assert.rejects(tx.notification.create({ data: notice }), { code: 'P2002' })
    throw rollback
  }, { maxWait: 15000, timeout: 30000 }), (error) => {
    if (error !== rollback) throw error
    return true
  })
})
