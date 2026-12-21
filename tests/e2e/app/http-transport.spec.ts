import { expect, test } from './fixtures'

for (const status of [202, 204]) {
  test(`Axios accepts an empty ${status} response in the browser`, async ({
    page,
  }) => {
    await page.route('**/api/v1/axios-empty', (route) =>
      route.fulfill({ status }),
    )
    await page.goto('/')
    const result = await page.evaluate(async () => {
      const modulePath = '/src/lib/http.ts'
      const { request } = await import(modulePath)
      return (await request('/api/v1/axios-empty')) === undefined
    })
    expect(result).toBe(true)
  })
}

test('Axios refuses redirects before forwarding authenticated writes', async ({
  page,
}) => {
  let submitted = 0
  let redirected = 0
  await page.route('**/api/v1/axios-probe', async (route) => {
    submitted++
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers().authorization).toBe(
      'Bearer synthetic-token',
    )
    await route.fulfill({
      status: 307,
      headers: { Location: '/api/v1/redirect-target' },
    })
  })
  await page.route('**/api/v1/redirect-target', async (route) => {
    redirected++
    await route.fulfill({ json: { unexpected: true } })
  })
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const modulePath = '/src/lib/http.ts'
    const { request } = await import(modulePath)
    try {
      await request('/api/v1/axios-probe', {
        method: 'POST',
        headers: { Authorization: 'Bearer synthetic-token' },
        body: JSON.stringify({ value: 'synthetic-body' }),
      })
      return { code: 'UNEXPECTED_SUCCESS', properties: '' }
    } catch (error) {
      return {
        code: error instanceof Error ? error.message : 'UNKNOWN',
        properties: JSON.stringify(error),
      }
    }
  })
  expect(result.code).toBe('NETWORK_ERROR')
  expect(result.properties).not.toMatch(
    /synthetic-token|synthetic-body|config|cause/,
  )
  expect(submitted).toBe(1)
  expect(redirected).toBe(0)
})

test('Axios sends same-origin cookies and CSRF while HTTP failures remain sanitized', async ({
  page,
  context,
}) => {
  const base = test.info().project.use.baseURL!
  await context.addCookies([
    { name: 'transport-cookie', value: 'synthetic-cookie', url: base },
  ])
  let submitted = 0
  await page.route('**/api/v1/axios-probe', async (route) => {
    submitted++
    expect(route.request().headers().cookie).toContain(
      'transport-cookie=synthetic-cookie',
    )
    expect(route.request().headers()['x-csrf-token']).toBe('synthetic-csrf')
    await route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        code: 'AUTH_SERVICE_UNAVAILABLE',
        traceId: 'safe-trace',
        detail: 'synthetic-sensitive-detail',
      }),
    })
  })
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const modulePath = '/src/lib/http.ts'
    const { request } = await import(modulePath)
    try {
      await request('/api/v1/axios-probe', {
        method: 'POST',
        headers: { 'X-CSRF-TOKEN': 'synthetic-csrf' },
      })
      return ''
    } catch (error) {
      return JSON.stringify(error)
    }
  })
  expect(JSON.parse(result)).toMatchObject({
    code: 'AUTH_SERVICE_UNAVAILABLE',
    status: 503,
    traceId: 'safe-trace',
  })
  expect(result).not.toMatch(/synthetic-sensitive-detail|config|request|cause/)
  expect(submitted).toBe(1)
})

test('Axios browser deadline stops a stalled request', async ({ page }) => {
  await page.route('**/api/v1/axios-probe', () => {})
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const modulePath = '/src/lib/http.ts'
    const { request } = await import(modulePath)
    const started = performance.now()
    try {
      await request('/api/v1/axios-probe')
      return { code: 'UNEXPECTED_SUCCESS', elapsed: 0 }
    } catch (error) {
      return {
        code: error instanceof Error ? error.message : 'UNKNOWN',
        elapsed: performance.now() - started,
      }
    }
  })
  expect(result.code).toBe('REQUEST_TIMEOUT')
  expect(result.elapsed).toBeGreaterThanOrEqual(14500)
  expect(result.elapsed).toBeLessThan(20000)
})
