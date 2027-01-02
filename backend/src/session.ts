import { createHash, randomBytes } from 'node:crypto'
import type { CookieOptions, Request, Response, NextFunction } from 'express'
import { getDb } from './db.js'

export const randomToken = () => randomBytes(32).toString('base64url')
export const digest = (token: string) => createHash('sha256').update(token).digest()

export function fail(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } })
}

export function readToken(req: Request, name: string): string | undefined {
  const value = req.cookies[name]
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined
}

async function sessionUser(req: Request) {
  const access = readToken(req, 'accessToken')
  const session = access && await getDb().session.findUnique({
    where: { accessTokenHash: digest(access), revokedAt: null, expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, username: true } } },
  })
  return session ? session.user : null
}

export async function optionalUser(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD') res.locals.user = await sessionUser(req)
  next()
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = res.locals.user ?? await sessionUser(req)
  if (!user) return fail(res, 401, 'UNAUTHENTICATED', '로그인이 필요합니다.')
  res.locals.user = user
  next()
}

const accessLifetime = 15 * 60 * 1000
const refreshLifetime = 14 * 24 * 60 * 60 * 1000

function newTokens() {
  const access = randomToken()
  const refresh = randomToken()
  const now = Date.now()
  return {
    data: {
      accessTokenHash: digest(access),
      refreshTokenHash: digest(refresh),
      expiresAt: new Date(now + accessLifetime),
      refreshExpiresAt: new Date(now + refreshLifetime),
    },
    send(res: Response, cookies: CookieOptions) {
      res.cookie('accessToken', access, { ...cookies, path: '/api', maxAge: accessLifetime })
      res.cookie('refreshToken', refresh, { ...cookies, path: '/api/auth', maxAge: refreshLifetime })
    },
  }
}

export async function login(sub: string, res: Response, cookies: CookieOptions) {
  const db = getDb()
  const tokens = newTokens()
  const user = await db.user.upsert({
    where: { googleSub: sub },
    create: { googleSub: sub },
    update: {},
    select: { id: true },
  }).catch(async error => {
    // A second callback can create the same Google account concurrently.
    if (error.code !== 'P2002') throw error
    return db.user.findUniqueOrThrow({ where: { googleSub: sub }, select: { id: true } })
  })
  await db.session.create({ data: { userId: user.id, ...tokens.data } })
  tokens.send(res, cookies)
}

export async function refresh(req: Request, res: Response, cookies: CookieOptions) {
  const current = readToken(req, 'refreshToken')
  const tokens = newTokens()
  // Consume the old refresh token and rotate both hashes in one write.
  const changed = current && await getDb().session.updateMany({
    where: {
      refreshTokenHash: digest(current), revokedAt: null, refreshExpiresAt: { gt: new Date() },
    },
    data: tokens.data,
  })
  if (!changed || changed.count !== 1) {
    return fail(res, 401, 'REFRESH_EXPIRED', '다시 로그인해 주세요.')
  }
  tokens.send(res, cookies)
  res.sendStatus(204)
}

export async function logout(req: Request, res: Response, cookies: CookieOptions) {
  const access = readToken(req, 'accessToken')
  const refresh = readToken(req, 'refreshToken')
  if (access || refresh) {
    await getDb().session.updateMany({
      where: {
        revokedAt: null,
        OR: [
          ...(access ? [{ accessTokenHash: digest(access) }] : []),
          ...(refresh ? [{ refreshTokenHash: digest(refresh) }] : []),
        ],
      },
      data: { revokedAt: new Date() },
    })
  }
  res.clearCookie('accessToken', { ...cookies, path: '/api' })
  res.clearCookie('refreshToken', { ...cookies, path: '/api/auth' })
  res.sendStatus(204)
}

export async function cleanSessions(now = new Date()) {
  await getDb().session.deleteMany({
    where: {
      OR: [
        { revokedAt: { not: null } },
        {
          expiresAt: { lte: now },
          OR: [{ refreshExpiresAt: null }, { refreshExpiresAt: { lte: now } }],
        },
      ],
    },
  })
}
