import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { getDb } from '../src/db.js'
import { googleProvider } from '../src/google.js'
import { digest } from '../src/session.js'

const origin = 'https://test.example'
const callback = '/api/auth/google/callback'
const me = '/api/users/me'
const put = me + '/username'
const availability = '/api/users/duplication'
const renew = '/api/auth/refresh'
const signout = '/api/auth/logout'

function cookie(response: request.Response, name: string) {
  const values = response.get('Set-Cookie') ?? []
  const line = values.find((v: string) => v.startsWith(name + '='))
  assert.ok(line)
  assert.match(line, /HttpOnly; Secure; SameSite=Lax/)
  return line.split(';')[0]
}

test('Google authentication and username API with MySQL', async (t) => {
  assert.match(new URL(process.env.DATABASE_URL ?? '').pathname, /_test$/)
  const db = getDb()
  const subjects = [randomUUID(), randomUUID()]
  t.after(async () => {
    try {
      const where = { googleSub: { in: subjects } }
      await db.session.deleteMany({ where: { user: where } })
      await db.user.deleteMany({ where })
    } finally {
      await db.$disconnect()
    }
  })

  const provider = googleProvider(origin, 'test-client', 'test-secret')!
  const api = request(createApp(origin, {
    ...provider,
    async getSubject(code, verifier) {
      if (code !== digest(verifier).toString('base64url')) throw new Error('bad code')
      return subjects[account]
    },
  }))
  let account = 0
  async function start() {
    const response = await api.get('/api/auth/google').expect(302)
    const url = new URL(response.headers.location)
    assert.equal(url.origin, 'https://accounts.google.com')
    assert.equal(url.searchParams.get('redirect_uri'), origin + callback)
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    const cookies = [cookie(response, 'oauthState'), cookie(response, 'oauthVerifier')]
    return {
      cookies,
      state: url.searchParams.get('state')!,
      code: url.searchParams.get('code_challenge')!,
    }
  }
  async function login() {
    const { cookies, state, code } = await start()
    const response = await api.get(callback).set('Cookie', cookies).query({ state, code })
      .expect(302).expect('Location', '/')
    return [cookie(response, 'accessToken'), cookie(response, 'refreshToken')]
  }

  await t.test('rejects missing auth, malformed requests and cross-origin writes', async () => {
    await api.get(me).expect(401)
    await api.get(availability).expect(401)
    await api.put(put).expect(401)
    await api.post(renew).expect(401)
    await api.post(signout).expect(204)
    await api.post(signout).set('Origin', 'https://other.example').expect(403)
    await api.put(put).type('json').send('{').expect(400)
  })
  await t.test('validates state, handles cancellation and rejects invalid codes', async () => {
    const { cookies, state, code } = await start()
    await api.get(callback).query({ state, code }).expect(400)
    await api.get(callback).set('Cookie', cookies).query({ state: 'wrong', code }).expect(400)
    await api.get(callback).set('Cookie', cookies).query({ state, code: 'wrong' }).expect(400)
    await api.get(callback).set('Cookie', cookies).query({ state, error: 'access_denied' })
      .expect(302).expect('Location', '/login?error=access_denied')
  })

  const first = await login()
  const current = await api.get(me).set('Cookie', first).expect(200)
  assert.deepEqual(current.body, { id: current.body.id, username: null })
  const again = await login()
  await api.get(me).set('Cookie', again).expect(200, current.body)
  account = 1
  const second = await login()
  const username = 'u_' + randomUUID().slice(0, 8)
  await t.test('validates input and allows only one case-insensitive registration', async () => {
    await api.put(put).set('Cookie', first).send({ username: 'a!' }).expect(400)
    await api.get(availability).set('Cookie', first).expect(400)
    await api.get(availability).set('Cookie', first).query({ username }).expect(200, { available: true })
    const results = await Promise.all([
      api.put(put).set('Cookie', first).send({ username }),
      api.put(put).set('Cookie', second).send({ username: username.toUpperCase() }),
    ])
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
    assert.equal(results.find(r => r.status === 409)?.body.error.code, 'USERNAME_TAKEN')
    const winner = results[0].status === 200 ? first : second
    const saved = results.find(r => r.status === 200)!.body
    await api.put(put).set('Cookie', winner).send(saved).expect(200, saved)
    const locked = await api.put(put).set('Cookie', winner).send({ username: 'changed' }).expect(409)
    assert.equal(locked.body.error.code, 'USERNAME_LOCKED')
    await api.get(availability).set('Cookie', first).query({ username }).expect(200, { available: false })
  })
  await t.test('expires access, rotates tokens once and revokes the session on logout', async () => {
    await db.session.updateMany({
      where: { userId: current.body.id }, data: { expiresAt: new Date(0) },
    })
    await api.get(me).set('Cookie', first).expect(401)
    const results = await Promise.all([0, 1].map(() => api.post(renew).set('Cookie', first)))
    assert.deepEqual(results.map(r => r.status).sort(), [204, 401])
    const rotated = results.find(r => r.status === 204)!
    const fresh = [cookie(rotated, 'accessToken'), cookie(rotated, 'refreshToken')]
    await api.get(me).set('Cookie', fresh).expect(200)
    await api.post(signout).set('Cookie', fresh).expect(204)
    await api.get(me).set('Cookie', fresh).expect(401)
    await api.post(renew).set('Cookie', fresh).expect(401)
    await db.session.updateMany({
      where: { userId: current.body.id }, data: { refreshExpiresAt: new Date(0) },
    })
    await api.post(renew).set('Cookie', again).expect(401)
  })
})
