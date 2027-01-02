import assert from 'node:assert/strict'
import test from 'node:test'
import request from 'supertest'
import { createApp } from '../src/app.js'

const callback = '/api/auth/google/callback'

test('Google login returns to localhost only for the dev proxy outside production', async t => {
  const saved = { ...process.env }
  t.after(() => { process.env = saved })
  process.env.GOOGLE_CLIENT_ID = 'test-client'
  process.env.GOOGLE_CLIENT_SECRET = 'test-secret'
  delete process.env.NODE_ENV
  const api = request(createApp('https://test.example'))
  const start = async (host?: string) => {
    const call = api.get('/api/auth/google')
    if (host) call.set('X-Dev-Host', host)
    const response = await call.expect(302)
    return {
      redirect: new URL(response.headers.location).searchParams.get('redirect_uri'),
      secure: response.get('Set-Cookie')!.every(value => value.includes('; Secure')),
    }
  }
  const site = { redirect: 'https://test.example' + callback, secure: true }

  assert.deepEqual(await start('localhost:3000'), { redirect: 'http://localhost:3000' + callback, secure: false })
  assert.deepEqual(await start(), site)
  assert.deepEqual(await start('evil.example'), site)
  process.env.NODE_ENV = 'production'
  assert.deepEqual(await start('localhost:3000'), site)
})
