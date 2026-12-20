import { expect, test } from '@playwright/test'
test('Docker forwards only explicit authentication namespaces and never caches private responses', async ({
  request,
}) => {
  const csrf = await request.get('/api/v1/auth/csrf')
  expect(csrf.status()).toBe(200)
  expect(csrf.headers()['server']).toMatch(/nginx/)
  expect(csrf.headers()['cache-control']).toContain('no-store')
  const body = await csrf.json()
  expect(body.headerName).toBe('X-CSRF-TOKEN')
  for (const path of [
    '/api/v1/members/me',
    '/api/v1/members/security/passkeys',
  ]) {
    const denied = await request.get(path)
    expect(denied.status()).toBe(401)
    expect(denied.headers()['cache-control']).toContain('no-store')
    expect(denied.headers()['content-type']).toContain('json')
    expect((await denied.json()).code).toBe('AUTHENTICATION_REQUIRED')
  }
  const blocked = await request.post('/api/v1/auth/password/signup', {
    data: {},
  })
  expect(blocked.status()).toBe(403)
  expect(blocked.headers()['cache-control']).toContain('no-store')
  expect((await blocked.json()).code).toBe('CSRF_REJECTED')
  const unknown = await request.get('/api/v1/authentication/unapproved')
  expect(unknown.status()).toBe(404)
  expect(await unknown.text()).not.toContain('<div id="app"')
})
import { mailProof } from '../e2e-auth/helpers/mail'

test('Docker password login stays within the local latency budget', async ({
  request,
}) => {
  const post = async (path: string, data: unknown) => {
    const csrf = await (await request.get('/api/v1/auth/csrf')).json()
    return request.post(path, { headers: { 'X-CSRF-TOKEN': csrf.token }, data })
  }
  const email = 'docker-perf-' + crypto.randomUUID() + '@example.com'
  expect(
    (
      await post('/api/v1/auth/passkeys/email', { email, purpose: 'SIGNUP' })
    ).status(),
  ).toBe(202)
  const confirmation = await post('/api/v1/auth/passkeys/email/confirm', {
    token: await mailProof(request, email),
  })
  expect(confirmation.status()).toBe(200)
  const { verificationId } = await confirmation.json()
  expect(
    (
      await post('/api/v1/auth/password/signup', {
        verificationId,
        password: '12345678',
        termsAccepted: true,
        privacyAccepted: true,
        investmentProfileConsent: false,
      })
    ).status(),
  ).toBe(200)
  const samples: number[] = []
  for (let i = 0; i < 8; i++) {
    const start = Date.now()
    const result = await post('/api/v1/auth/password/login', {
      email,
      password: '12345678',
    })
    expect(result.status()).toBe(200)
    if (i >= 2) samples.push(Date.now() - start)
  }
  samples.sort((a, b) => a - b)
  console.log(
    JSON.stringify({
      scenario: 'docker_password_login_csrf',
      samples: 6,
      warmup: 2,
      concurrency: 1,
      p50Ms: samples[2],
      p95Ms: samples[5],
      errors: 0,
    }),
  )
  expect(samples[5]).toBeLessThan(1500)
  expect((await post('/api/v1/auth/logout', {})).status()).toBe(204)
})
