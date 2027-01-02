import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import { callbackPath, googleProvider } from './google.js'
import { digest, fail, login, logout, randomToken, readToken, refresh, optionalUser } from './session.js'
import { users } from './users.js'
import { imageRouter } from './images.js'
import { decisions } from './decisions.js'
import { juryDecisions, matching } from './jury.js'
import { moderation } from './moderation.js'
import { notifications } from './notifications.js'

export function createApp(
  origin = new URL(process.env.APP_ORIGIN || 'http://localhost:3000').origin,
  google = googleProvider(origin, process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET),
  uploadDir?: string,
) {
  const app = express()
  const localOrigin = 'http://localhost:3000'
  const localGoogle = origin === localOrigin ? google :
    googleProvider(localOrigin, process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)
  function settings(req: express.Request) {
    // The Vite proxy replaces Host when it targets the deployed API, so it sends the original in X-Dev-Host.
    const local = process.env.NODE_ENV !== 'production' &&
      (req.headers.host === 'localhost:3000' || req.headers['x-dev-host'] === 'localhost:3000')
    const site = local ? localOrigin : origin
    const cookies = { httpOnly: true, sameSite: 'lax' as const, secure: site.startsWith('https:') }
    return { site, cookies, flowCookie: { ...cookies, path: callbackPath }, google: local ? localGoogle : google }
  }
  const invalidCallback = (res: express.Response) =>
    fail(res, 400, 'INVALID_CALLBACK', '로그인을 다시 시도해 주세요.')

  app.disable('x-powered-by')
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== settings(req).site) {
      return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')
    }
    next()
  }, cookieParser(), express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.get('/api/auth/google', (req, res) => {
    const { google, flowCookie } = settings(req)
    if (!google) return fail(res, 503, 'OAUTH_NOT_CONFIGURED', 'Google 로그인 설정이 필요합니다.')
    const state = randomToken()
    const verifier = randomToken()
    res.cookie('oauthState', state, { ...flowCookie, maxAge: 600_000 })
    res.cookie('oauthVerifier', verifier, { ...flowCookie, maxAge: 600_000 })
    res.redirect(google.authorizationUrl(state, digest(verifier).toString('base64url')))
  })

  app.get(callbackPath, async (req, res) => {
    const { google, cookies, flowCookie } = settings(req)
    res.set('Referrer-Policy', 'no-referrer')
    const state = readToken(req, 'oauthState')
    const verifier = readToken(req, 'oauthVerifier')
    if (!google || !state || !verifier || req.query.state !== state) return invalidCallback(res)
    res.clearCookie('oauthState', flowCookie)
    res.clearCookie('oauthVerifier', flowCookie)
    if (req.query.error === 'access_denied') return res.redirect('/login?error=access_denied')
    const { code } = req.query
    if (req.query.error || typeof code !== 'string' || !code) return invalidCallback(res)

    let sub: string
    try {
      sub = await google.getSubject(code, verifier)
    } catch {
      return invalidCallback(res)
    }
    await login(sub, res, cookies)
    res.redirect('/')
  })

  app.post('/api/auth/logout', (req, res) => logout(req, res, settings(req).cookies))
  app.post('/api/auth/refresh', (req, res) => refresh(req, res, settings(req).cookies))
  app.use('/api', moderation)
  app.use('/api/users', users)
  app.use('/api/matching', matching)
  app.use('/api/decisions', optionalUser, juryDecisions, decisions)
  app.use('/api/notifications', notifications)
  app.use('/api/images', optionalUser, imageRouter(uploadDir))
  app.use('/api', (_req, res) => fail(res, 404, 'NOT_FOUND', '요청한 대상을 찾을 수 없습니다.'))

  const onError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error)
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
      return fail(res, 400, 'INVALID_REQUEST', '요청값을 확인해 주세요.')
    }
    console.error('API request failed', error.name, error.code)
    fail(res, 500, 'INTERNAL_SERVER_ERROR', '처리 중 오류가 발생했습니다.')
  }
  app.use(onError)
  return app
}
