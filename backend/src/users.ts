import { Router, type Response } from 'express'
import { getDb } from './db.js'
import { listMyDecisions } from './decisions.js'
import { fail, requireUser } from './session.js'

export const users = Router()
users.use(requireUser)
users.get('/me/decisions', listMyDecisions)

function validUsername(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{3,20}$/.test(value)
}

function invalidUsername(res: Response) {
  fail(res, 400, 'INVALID_USERNAME', '아이디는 영문, 숫자, 밑줄로 3~20자까지 입력해 주세요.')
}

users.get('/me', (_req, res) => {
  res.json(res.locals.user)
})

users.get('/duplication', async (req, res) => {
  const { username } = req.query
  if (!validUsername(username)) return invalidUsername(res)
  const user = await getDb().user.findUnique({ where: { username }, select: { id: true } })
  res.json({ available: !user })
})

users.put('/me/username', async (req, res) => {
  const username = req.body?.username
  if (!validUsername(username)) return invalidUsername(res)

  const db = getDb()
  const id: number = res.locals.user.id
  try {
    const updated = await db.user.updateMany({ where: { id, username: null }, data: { username } })
    if (!updated.count) {
      const saved = await db.user.findUniqueOrThrow({ where: { id }, select: { username: true } })
      if (saved.username !== username) {
        return fail(res, 409, 'USERNAME_LOCKED', '등록한 아이디는 변경할 수 없습니다.')
      }
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      return fail(res, 409, 'USERNAME_TAKEN', '이미 사용 중인 아이디입니다.')
    }
    throw error
  }
  res.json({ username })
})
