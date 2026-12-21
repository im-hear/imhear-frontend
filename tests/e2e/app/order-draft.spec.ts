import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const account = {
  accountId: '20000000-0000-4000-8000-000000000001',
  environment: 'paper',
  source: 'kiwoom-rest',
  currency: 'KRW',
}
const session = {
  tokenType: 'Bearer',
  accessToken: 'fixture.payload.signature',
  expiresAt: '2099-01-01T00:00:00Z',
  member: {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'demo@example.test',
    displayName: '회원',
    investmentProfileConsent: false,
  },
}
const draftId = '30000000-0000-4000-8000-000000000001'
const base = '/api/v1/accounts/' + account.accountId

async function openOrder(page: Page, side: 'BUY' | 'SELL', failFirst = false) {
  const keys: string[] = []
  const unexpected: string[] = []
  const query = {
    symbol: '005930',
    side,
    orderType: side === 'BUY' ? 'LIMIT' : 'MARKET',
    ...(side === 'BUY' && { limitPrice: '70000' }),
  }
  const terms = { ...query, limitPrice: query.limitPrice ?? null }
  await page.addInitScript(() => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false }),
    )
  })
  // All requests stay in the browser fixture, including unexpected order writes.
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const operation = request.method() + ' ' + pathname
    if (operation === 'GET /api/v1/auth/csrf')
      return route.fulfill({
        json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' },
      })
    if (operation === 'POST /api/v1/auth/refresh')
      return route.fulfill({ json: session })
    if (pathname.startsWith('/api/v1/accounts'))
      expect(request.headers().authorization).toBe(
        'Bearer ' + session.accessToken,
      )
    if (operation === 'GET /api/v1/accounts')
      return route.fulfill({ json: [account] })
    if (operation === 'GET ' + base + '/order-capacity') {
      expect(Object.fromEntries(searchParams)).toEqual(query)
      return route.fulfill({
        json: {
          ...terms,
          accountId: account.accountId,
          referencePrice: '70000',
          availableAmount: '210000',
          availableQuantity: '3',
          fetchedAt: new Date().toISOString(),
        },
      })
    }
    if (operation === 'POST ' + base + '/order-drafts') {
      const headers = request.headers()
      expect(headers['x-csrf-token']).toBe('test-csrf')
      expect(headers['idempotency-key']).toMatch(
        /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,
      )
      keys.push(headers['idempotency-key']!)
      const body = request.postDataJSON()
      if (side === 'SELL') expect(body).not.toHaveProperty('limitPrice')
      expect({ ...body, limitPrice: body.limitPrice ?? null }).toEqual({
        ...terms,
        quantity: '2',
      })
      if (failFirst && keys.length === 1)
        return route.fulfill({
          status: 503,
          json: { code: 'ORDER_STORE_UNAVAILABLE' },
        })
      return route.fulfill({
        json: {
          ...terms,
          accountId: account.accountId,
          draftId,
          status: 'DRAFT',
          version: 1,
          quantity: '2',
          referencePrice: '70000',
          estimatedAmount: '140000',
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 60000).toISOString(),
        },
      })
    }
    if (operation === 'GET ' + base + '/order-drafts/' + draftId)
      return route.fulfill({
        status: 410,
        json: { code: 'ORDER_DRAFT_EXPIRED' },
      })
    unexpected.push(operation)
    return route.abort()
  })
  await page.goto('/order/005930?side=' + side.toLowerCase())
  if (side === 'BUY')
    await page.getByRole('textbox', { name: '지정가' }).fill('70000')
  else await page.getByRole('radio', { name: '시장가' }).check()
  await page.getByRole('button', { name: '주문 가능 금액·수량 조회' }).click()
  await expect(page.locator('main')).toContainText('210,000')
  const quantity = page.getByRole('textbox', { name: '주문 수량' })
  const create = page.getByRole('button', { name: '초안 만들기' })
  return { keys, unexpected, quantity, create }
}

test('limit buy blocks excess quantity and handles an expired draft without sending an order', async ({
  page,
}) => {
  const { keys, unexpected, quantity, create } = await openOrder(page, 'BUY')
  await quantity.fill('4')
  await expect(create).toBeDisabled()
  expect(keys).toHaveLength(0)
  await quantity.fill('2')
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/order-drafts') &&
      response.request().method() === 'POST',
  )
  await create.click()
  const stored = await (await created).json()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
  await expect(page.locator('main')).toContainText('140,000')
  await page.route(
    '**/order-drafts/' + draftId,
    (route) => route.fulfill({ json: stored }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '초안 다시 확인' }).click()
  await expect(page.locator('main')).toContainText(
    '저장된 초안과 내용이 일치해요',
  )
  await page.getByRole('button', { name: '초안 다시 확인' }).click()
  await expect(page.locator('main')).toContainText('만료')
  await expect(
    page.getByRole('button', { name: '초안 다시 확인' }),
  ).toHaveCount(0)
  expect(keys).toHaveLength(1)
  expect(unexpected).toEqual([])
})

test('editing the price clears the limit and a rejected submission requires a new lookup', async ({
  page,
}) => {
  const { create, quantity } = await openOrder(page, 'BUY')
  const price = page.getByRole('textbox', { name: '지정가' })
  await price.fill('71000')
  await expect(create).toBeDisabled()
  await expect(page.locator('main')).not.toContainText('210,000')
  await price.fill('70000')
  await page.getByRole('button', { name: '주문 가능 금액·수량 조회' }).click()
  await quantity.fill('0')
  await expect(create).toBeDisabled()
  await quantity.fill('2')
  await page.route('**/order-drafts', (route) =>
    route.fulfill({ status: 422, json: { code: 'ORDER_CAPACITY_EXCEEDED' } }),
  )
  await create.click()
  await expect(page.getByRole('alert')).toContainText('한도')
  await expect(create).toBeDisabled()
  await expect(page.locator('main')).not.toContainText('210,000')
})

test('large text fits a narrow screen and a 401 removes financial data without replay', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const { create, quantity } = await openOrder(page, 'BUY')
  await quantity.fill('2')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const report = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([])
  let writes = 0
  await page.route('**/order-drafts', (route) => {
    writes++
    return route.fulfill({ status: 401, json: { code: 'SESSION_EXPIRED' } })
  })
  await create.click()
  await expect(
    page.getByRole('heading', { name: '로그인이 필요해요' }),
  ).toBeVisible()
  await expect(page.locator('main')).not.toContainText('210,000')
  expect(writes).toBe(1)
})

test('a truncated successful response retains the original intent key', async ({
  page,
}) => {
  const { keys, quantity, create } = await openOrder(page, 'BUY')
  await quantity.fill('2')
  await page.route(
    '**/order-drafts',
    (route) => {
      keys.push(route.request().headers()['idempotency-key']!)
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"draftId":',
      })
    },
    { times: 1 },
  )
  await create.click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(keys).toHaveLength(1)
  await create.click()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
  expect(keys).toEqual([keys[0], keys[0]])
})

test('market sell omits limit price and reuses the intent key only on explicit retry', async ({
  page,
}) => {
  const { keys, unexpected, quantity, create } = await openOrder(
    page,
    'SELL',
    true,
  )
  await quantity.fill('2')
  await create.click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(keys).toHaveLength(1)
  await create.click()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
  expect(keys).toEqual([keys[0], keys[0]])
  expect(unexpected).toEqual([])
})
