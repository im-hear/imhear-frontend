import { createServer, type ServerResponse } from 'node:http'
import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { restQuote, tick } from '../../fixtures/stock/fixtures'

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

function accountSnapshot(operation: string, invested: boolean) {
  const fetchedAt = '2026-12-21T01:00:00Z'
  if (operation === 'GET ' + base + '/balance')
    return {
      account,
      fetchedAt,
      balance: {
        cashBalance: '210000',
        totalEvaluation: invested ? '360000' : '210000',
      },
    }
  if (operation === 'GET ' + base + '/holdings')
    return {
      account,
      fetchedAt,
      holdings: invested
        ? [
            {
              symbol: '035420',
              name: '네이버',
              quantity: '2',
              orderableQuantity: '2',
              averagePurchasePrice: '70000',
              currentPrice: '75000',
              evaluationAmount: '150000',
              profitLoss: '10000',
              profitLossRate: '7.14',
            },
          ]
        : [],
    }
}

async function openOrder(
  page: Page,
  side: 'BUY' | 'SELL',
  failFirst = false,
  fontScale = 1,
  streamUrl?: string,
  handoff = false,
  fromVoice = false,
) {
  const keys: string[] = []
  const unexpected: string[] = []
  const query = {
    symbol: '005930',
    side,
    orderType: side === 'BUY' ? 'LIMIT' : 'MARKET',
    ...(side === 'BUY' && { limitPrice: '70000' }),
  }
  const terms = { ...query, limitPrice: query.limitPrice ?? null }
  await page.addInitScript((scale) => {
    localStorage.setItem(
      'imhear.preferences.v1',
      JSON.stringify({ mode: 'large', autoHelp: false, fontScale: scale }),
    )
  }, fontScale)
  // All requests stay in the browser fixture, including unexpected order writes.
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const operation = request.method() + ' ' + pathname
    if (streamUrl && operation === 'GET /api/v1/quotes/005930/stream')
      return route.continue({ url: streamUrl })
    if (streamUrl && operation === 'GET /api/v1/quotes/005930')
      return route.fulfill({ json: restQuote })
    if (operation === 'GET /api/v1/quotes/005930')
      return route.fulfill({
        json: {
          ...restQuote,
          source: 'kiwoom-rest-price',
          asOf: null,
          status: 'unverified',
          sourceEventId: null,
          orderKey: null,
        },
      })
    if (operation === 'GET /api/v1/notifications')
      return route.fulfill({
        json: {
          items: [],
          rules: [],
          unreadCount: 0,
          watched: [],
          tradeAlerts: false,
          newsAlerts: false,
          disclosureAlerts: false,
        },
      })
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
    if (operation === 'GET ' + base + '/pending-execution')
      return route.fulfill({ status: 204 })
    if (operation === 'GET ' + base + '/orders')
      return route.fulfill({
        json: { accountId: account.accountId, date: '2026-12-21', orders: [] },
      })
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
    const snapshot = accountSnapshot(operation, false)
    if (snapshot) return route.fulfill({ json: snapshot })
    unexpected.push(operation)
    return route.abort()
  })
  if (fromVoice) {
    const text = '삼성전자 2주를 지정가 7만 원에 매수'
    await page.addInitScript(() => {
      class Recognition {
        onresult?: (event: unknown) => void
        start() {
          window.addEventListener(
            'order-voice',
            (event) => {
              this.onresult?.({
                results: [
                  {
                    0: { transcript: (event as CustomEvent<string>).detail },
                    isFinal: true,
                    length: 1,
                  },
                ],
              })
            },
            { once: true },
          )
        }
        abort() {}
        stop() {}
      }
      Object.assign(window, { SpeechRecognition: Recognition })
    })
    await page.route('**/api/v1/agent/questions', (route) => {
      expect(route.request().postDataJSON()).toEqual({ query: text })
      expect(route.request().headers().authorization).toBe(
        'Bearer ' + session.accessToken,
      )
      return route.fulfill({
        json: { route: { intent: 'ORDER_DRAFT', symbol: '005930' } },
      })
    })
    await page.goto('/agent')
    await page.getByRole('button', { name: '음성 대화' }).click()
    await expect(page.getByRole('dialog')).toContainText('듣고 있어요')
    await page.evaluate((detail) => {
      window.dispatchEvent(new CustomEvent('order-voice', { detail }))
    }, text)
    await page.getByRole('link', { name: '모의주문 조건 확인' }).click()
    await expect(page.getByRole('textbox', { name: '지정가' })).toHaveValue(
      '70000',
    )
    await expect(page.getByRole('textbox', { name: '주문 수량' })).toHaveValue(
      '2',
    )
  } else {
    await page.goto(
      '/order/005930?side=' +
        side.toLowerCase() +
        (handoff ? '&handoff=1&quantity=2&orderType=MARKET' : ''),
    )
    if (side === 'BUY')
      await page.getByRole('textbox', { name: '지정가' }).fill('70000')
    else await page.getByRole('radio', { name: '시장가' }).check()
  }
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

test('partial agent handoff leaves quantity and price type for explicit entry', async ({
  page,
}) => {
  const { keys, unexpected } = await openOrder(page, 'BUY')
  for (const [query, quantity] of [
    ['', ''],
    ['&quantity=2', '2'],
  ]) {
    await page.goto('/order/005930?side=buy&handoff=1' + query)
    await expect(page.getByRole('radio', { name: '매수' })).toBeChecked()
    await expect(page.getByRole('radio', { name: '지정가' })).not.toBeChecked()
    await expect(page.getByRole('radio', { name: '시장가' })).not.toBeChecked()
    await expect(page.getByRole('textbox', { name: '주문 수량' })).toHaveValue(
      quantity!,
    )
    await expect(
      page.getByRole('button', { name: '초안 만들기' }),
    ).toBeDisabled()
  }
  expect(keys).toEqual([])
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
  await page.getByRole('button', { name: '기존 초안 복구' }).click()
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
  await page.getByRole('button', { name: '기존 초안 복구' }).click()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
  expect(keys).toEqual([keys[0], keys[0]])
  expect(unexpected).toEqual([])
})

test('recovers the same stored draft after reloading without another capacity lookup', async ({
  page,
}) => {
  const { keys, unexpected, quantity, create } = await openOrder(
    page,
    'SELL',
    false,
    1,
    undefined,
    true,
  )
  const stored = new Map<string, string>()
  await page.route('**/order-drafts', async (route) => {
    const key = route.request().headers()['idempotency-key']!
    if (stored.has(key)) return route.fallback()
    stored.set(key, draftId)
    keys.push(key)
    await route.abort('connectionreset')
  })
  await expect(quantity).toHaveValue('2')
  expect(keys).toHaveLength(0)
  await create.click()
  await expect(page.getByRole('alert')).toContainText('초안 생성 결과')
  await page.reload()
  await expect(page.getByRole('radio', { name: '시장가' })).toBeChecked()
  await expect(quantity).toHaveValue('2')
  await page.getByRole('button', { name: '기존 초안 복구' }).click()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBe(keys[1])
  expect(stored.size).toBe(1)
  expect(unexpected).toEqual([])
})

const ceremonyId = 'A'.repeat(43)
const orderPath = base + '/order-drafts/' + draftId
function receipt(status: 'ACCEPTED' | 'SUBMITTING' | 'UNKNOWN') {
  return {
    draftId,
    status,
    updatedAt: new Date().toISOString(),
    orderNumber: status === 'ACCEPTED' ? '0012345' : null,
  }
}

async function prepareSubmission(
  page: Page,
  outcome:
    | 'ACCEPTED'
    | 'UNKNOWN'
    | 'lost'
    | 'cancelled'
    | 'missing'
    | 'rejected'
    | 'disabled'
    | 'busy',
  fromVoice = false,
) {
  // Exercise the real browser adapter and serialization without touching a device.
  await page.addInitScript((cancel) => {
    Object.defineProperty(navigator.credentials, 'get', {
      value: async (options: CredentialRequestOptions) => {
        if (cancel) throw new DOMException('Cancelled', 'NotAllowedError')
        if (options.publicKey?.userVerification !== 'required')
          throw new Error('Missing verification')
        const bytes = new Uint8Array([1, 2, 3]).buffer
        const response = Object.create(
          AuthenticatorAssertionResponse.prototype,
          {
            clientDataJSON: { value: bytes },
            authenticatorData: { value: bytes },
            signature: { value: bytes },
            userHandle: { value: null },
          },
        )
        return Object.create(PublicKeyCredential.prototype, {
          id: { value: 'AQID' },
          rawId: { value: bytes },
          type: { value: 'public-key' },
          response: { value: response },
          getClientExtensionResults: { value: () => ({}) },
        })
      },
    })
  }, outcome === 'cancelled')
  const { keys, quantity, create, unexpected } = await openOrder(
    page,
    'BUY',
    false,
    1,
    undefined,
    false,
    fromVoice,
  )
  const writes: string[] = []
  const attempts: string[] = []
  await page.route('**' + orderPath + '/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.slice(orderPath.length)
    expect(req.headers().authorization).toBe('Bearer ' + session.accessToken)
    if (req.method() === 'GET' && path === '/execution') {
      attempts.push(path)
      if (outcome === 'missing')
        return route.fulfill({
          status: 404,
          json: { code: 'ORDER_EXECUTION_NOT_FOUND' },
        })
      if (outcome === 'rejected')
        return route.fulfill({
          json: {
            ...receipt('UNKNOWN'),
            status: 'REJECTED',
            failureCode: 'ORDER_CAPACITY_EXCEEDED',
          },
        })
      return route.fulfill({
        json: receipt(outcome === 'UNKNOWN' ? 'UNKNOWN' : 'ACCEPTED'),
      })
    }
    expect(req.method()).toBe('POST')
    expect(req.headers()['x-csrf-token']).toBe('test-csrf')
    writes.push(path)
    if (path === '/approval/options') {
      expect(req.postData()).toBeFalsy()
      if (outcome === 'disabled')
        return route.fulfill({
          status: 503,
          json: { code: 'ORDER_EXECUTION_DISABLED' },
        })
      return route.fulfill({
        json: {
          ceremonyId,
          publicKey: {
            challenge: 'B'.repeat(43),
            rpId: new URL(req.url()).hostname,
            allowCredentials: [{ type: 'public-key', id: 'AQID' }],
            userVerification: 'required',
            timeout: 60000,
          },
        },
      })
    }
    expect(path).toBe('/execute')
    const key = req.headers()['idempotency-key']
    expect(key).toMatch(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i)
    expect(key).not.toBe(keys[0])
    expect(req.postDataJSON()).toEqual({
      ceremonyId,
      credential: expect.objectContaining({
        type: 'public-key',
        id: 'AQID',
        response: expect.objectContaining({ signature: 'AQID' }),
      }),
    })
    if (outcome === 'busy') {
      await page.route('**' + base + '/pending-execution', (r) =>
        r.fulfill({
          json: {
            ...receipt('SUBMITTING'),
            draftId: '30000000-0000-4000-8000-000000000099',
          },
        }),
      )
      return route.fulfill({
        status: 409,
        json: { code: 'ORDER_ACCOUNT_BUSY' },
      })
    }
    if (outcome === 'missing')
      return route.fulfill({
        status: 503,
        json: { code: 'ORDER_RESULT_UNCONFIRMED' },
      })
    if (outcome === 'rejected')
      return route.fulfill({
        status: 422,
        json: { code: 'ORDER_CAPACITY_EXCEEDED' },
      })
    if (outcome === 'lost') return route.abort('connectionreset')
    if (outcome === 'cancelled')
      throw new Error('Cancelled approval must not submit')
    return route.fulfill({
      status: outcome === 'UNKNOWN' ? 202 : 200,
      json: receipt(outcome),
    })
  })
  if (!fromVoice) await quantity.fill('2')
  await create.click()
  const submit = page.getByRole('button', { name: '패스키로 모의주문 제출' })
  await expect(submit).toBeDisabled()
  await expect(submit.locator('.three-d--passkey')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(page.locator('#send-warning .three-d--passkey')).toBeVisible()
  await page.getByRole('checkbox', { name: '주문 조건을 확인했어요' }).check()
  await expect(submit).toBeEnabled()
  expect(writes).toEqual([])
  await submit.click()
  return { submit, writes, attempts, unexpected }
}

test('voice order intent hands off terms and requires a passkey before receipt', async ({
  page,
}) => {
  const { writes, unexpected } = await prepareSubmission(page, 'ACCEPTED', true)
  await expect(page.getByRole('heading', { name: '주문 접수' })).toBeVisible()
  await expect(page.locator('main')).toContainText('0012345')
  expect(writes).toEqual(['/approval/options', '/execute'])
  expect(unexpected).toEqual([])
})

test('explicit confirmation submits one signed request with a separate key and distinguishes receipt from fill', async ({
  page,
}) => {
  const { submit, writes, unexpected } = await prepareSubmission(
    page,
    'ACCEPTED',
  )
  await expect(page.getByRole('heading', { name: '주문 접수' })).toBeVisible()
  await expect(page.locator('main')).toContainText('체결')
  await expect(page.locator('main')).toContainText('0012345')
  await page.setViewportSize({ width: 320, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const report = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(report.violations.map((v) => v.id)).toEqual([])
  await expect(submit).toHaveCount(0)
  expect(writes).toEqual(['/approval/options', '/execute'])
  expect(unexpected).toEqual([])
})

test('cancelling WebAuthn does not submit an order', async ({ page }) => {
  const { writes, unexpected } = await prepareSubmission(page, 'cancelled')
  await expect(page.locator('main')).toContainText('취소')
  expect(writes).toEqual(['/approval/options'])
  expect(unexpected).toEqual([])
})

test('202 unknown never retries and pending status is recovered after navigation', async ({
  page,
}) => {
  const { writes, submit, unexpected } = await prepareSubmission(
    page,
    'UNKNOWN',
  )
  await expect(page.getByRole('heading', { name: '결과 미확정' })).toBeVisible()
  await expect(submit).toHaveCount(0)
  await page.route('**' + base + '/pending-execution', (route) => {
    expect(route.request().method()).toBe('GET')
    return route.fulfill({ json: receipt('SUBMITTING') })
  })
  await page.goto('/orders')
  await expect(page.getByText('오늘 주문 내역이 없어요.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '전송 중' })).toBeVisible()
  await page.getByRole('button', { name: '제출 기록 다시 확인' }).click()
  await expect(page.getByRole('heading', { name: '결과 미확정' })).toBeVisible()
  expect(writes).toEqual(['/approval/options', '/execute'])
  expect(unexpected).toEqual([])
})

test('lost execute response recovers by reading the record without replay', async ({
  page,
}) => {
  const { writes, attempts, unexpected } = await prepareSubmission(page, 'lost')
  const accepted = page.getByRole('heading', { name: '주문 접수' })
  await expect(accepted).toBeVisible()
  expect(attempts).toEqual(['/execution'])
  expect(writes).toEqual(['/approval/options', '/execute'])
  expect(unexpected).toEqual([])
})

test('a 404 after an uncertain result never enables another submission', async ({
  page,
}) => {
  const { writes, attempts, submit } = await prepareSubmission(page, 'missing')
  await expect(page.getByRole('alert')).toContainText('아직')
  await expect(submit).toHaveCount(0)
  await page.getByRole('button', { name: '제출 기록 다시 확인' }).click()
  await expect(page.getByRole('alert')).toContainText('아직')
  expect(attempts).toHaveLength(2)
  expect(writes).toEqual(['/approval/options', '/execute'])
})
test('a rejected preflight displays the stored reason without resubmission', async ({
  page,
}) => {
  const { submit, writes } = await prepareSubmission(page, 'rejected')
  await expect(page.getByRole('heading', { name: '주문 거절' })).toBeVisible()
  await expect(page.locator('main')).toContainText('초과')
  await expect(submit).toHaveCount(0)
  expect(writes).toHaveLength(2)
})
test('disabled paper trading stops before execution', async ({ page }) => {
  const { writes, submit } = await prepareSubmission(page, 'disabled')
  await expect(page.getByRole('alert')).toContainText('꺼져')
  await expect(submit).toBeDisabled()
  expect(writes).toEqual(['/approval/options'])
})
test('a concurrent claim shows the other pending order without attaching this draft', async ({
  page,
}) => {
  const { writes, submit } = await prepareSubmission(page, 'busy')
  await expect(page.getByRole('heading', { name: '전송 중' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('005930')
  await expect(submit).toHaveCount(0)
  expect(writes).toHaveLength(2)
})

test('keyboard users can review a draft at 200% and hear its terms without authorizing it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        cancel() {},
        speak(utterance: SpeechSynthesisUtterance) {
          document.documentElement.dataset.spoken = utterance.text
          utterance.onend?.(new SpeechSynthesisEvent('end', { utterance }))
        },
      },
    })
  })
  const { quantity, create, unexpected } = await openOrder(
    page,
    'BUY',
    false,
    2,
  )
  await expect(page.locator('html')).toHaveAttribute('data-large-text', 'true')
  await quantity.fill('2')
  await create.click()
  await expect(page.getByRole('heading', { name: '주문 초안' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: '주문 내용 듣기' }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute(
    'data-spoken',
    /2주 매수.*70,000원.*140,000원.*수수료.*패스키/,
  )
  const confirm = page.getByRole('checkbox', { name: '주문 조건을 확인했어요' })
  await expect(confirm).toHaveAccessibleDescription(/인증 즉시 전송.*2주 매수/)
  const submit = page.getByRole('button', { name: '패스키로 모의주문 제출' })
  await expect(submit).toBeDisabled()
  await confirm.press('Space')
  await expect(submit).toBeEnabled()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: '조건 수정하기' }).click()
  await expect(page.getByRole('heading', { name: '주문 조건' })).toBeFocused()
  expect(unexpected).toEqual([])
})

test('live price changes leave entered limits and confirmed draft amounts intact', async ({
  page,
}) => {
  let stream: ServerResponse | undefined
  const server = createServer((_req, res) => {
    stream = res
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Access-Control-Allow-Origin': '*',
    })
    res.write('event: snapshot\ndata: ' + JSON.stringify(tick) + '\n\n')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Missing local stream')
  const update = (price: string, index: number) =>
    stream?.write(
      'event: quote.updated\ndata: ' +
        JSON.stringify({
          ...tick,
          price,
          orderKey: tick.orderKey.slice(0, -1) + index,
          sourceEventId: String(index).repeat(64),
        }) +
        '\n\n',
    )
  try {
    await page.clock.setFixedTime(new Date(tick.receivedAt))
    const { quantity, create, unexpected } = await openOrder(
      page,
      'BUY',
      false,
      1,
      'http://127.0.0.1:' + address.port + '/stream',
    )
    const panel = page.locator('.order-quote')
    await expect(panel).toContainText('실시간')
    update('71000', 1)
    await expect(panel).toContainText('71,000원')
    const price = page.getByRole('textbox', { name: '지정가' })
    await expect(price).toHaveValue('70000')
    await quantity.fill('2')
    await create.click()
    await expect(page.getByRole('heading', { name: '주문 초안' })).toBeVisible()
    update('72000', 2)
    await expect(panel).toContainText('72,000원')
    await expect(page.locator('.ticket')).toContainText('140,000원')
    expect(unexpected).toEqual([])
  } finally {
    stream?.end()
    server.closeAllConnections()
    server.close()
  }
})

const partial = {
  orderNumber: '0000123',
  symbol: '005930',
  side: 'BUY',
  quantity: 5,
  price: 70000,
  filledQuantity: 2,
  remainingQuantity: 3,
  status: 'PARTIAL',
}
const historyRows = [
  partial,
  {
    ...partial,
    orderNumber: '0000124',
    symbol: '000660',
    side: 'SELL',
    filledQuantity: 0,
    remainingQuantity: 5,
    status: 'OPEN',
  },
  {
    ...partial,
    orderNumber: '0000125',
    price: 0,
    filledQuantity: 5,
    remainingQuantity: 0,
    status: 'FILLED',
  },
  {
    ...partial,
    orderNumber: '0000126',
    filledQuantity: 0,
    remainingQuantity: 0,
    status: 'UNCONFIRMED',
  },
]
async function historyFixture(page: Page, invested = true) {
  const unexpected: string[] = []
  let response: unknown = {
    accountId: account.accountId,
    date: '2026-12-21',
    orders: historyRows,
  }
  let status = 200,
    requests = 0
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    const operation = req.method() + ' ' + path
    if (operation === 'GET /api/v1/notifications')
      return route.fulfill({
        json: {
          items: [],
          rules: [],
          unreadCount: 0,
          watched: [],
          tradeAlerts: false,
          newsAlerts: false,
          disclosureAlerts: false,
        },
      })
    if (operation === 'GET /api/v1/auth/csrf')
      return route.fulfill({
        json: { headerName: 'X-CSRF-TOKEN', token: 'test-csrf' },
      })
    if (operation === 'POST /api/v1/auth/refresh')
      return route.fulfill({ json: session })
    if (operation === 'GET /api/v1/accounts')
      return route.fulfill({ json: [account] })
    if (operation === 'GET ' + base + '/pending-execution')
      return route.fulfill({ status: 204 })
    if (operation === 'GET ' + base + '/orders') {
      requests++
      expect(req.headers().authorization).toBe('Bearer ' + session.accessToken)
      return route.fulfill({ status, json: response })
    }
    const snapshot = accountSnapshot(operation, invested)
    if (snapshot) return route.fulfill({ json: snapshot })
    unexpected.push(operation)
    return route.abort()
  })
  await page.goto('/orders')
  const panel = page.getByRole('region', { name: '오늘의 주문 내역' })
  await expect(panel).toContainText('전체 4개 항목')
  return {
    panel,
    unexpected,
    calls: () => requests,
    set: (code: number, body: unknown) => {
      status = code
      response = body
    },
  }
}

test('history shows quantities, distinguishes missing quantity and filters partial fills without another request', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const { panel, unexpected, calls } = await historyFixture(page)
  const summary = page.locator('.account-history')
  await expect(summary).toContainText('원화 예수금')
  await expect(summary).toContainText('총 평가금액')
  await expect(summary).toContainText('210,000원')
  await expect(summary).toContainText('360,000원')
  const investment = summary.getByRole('button', { name: /내 투자/ })
  const holding = summary.getByRole('listitem').filter({ hasText: '네이버' })
  await expect(holding).toContainText('035420 · 2주')
  await expect(holding).toContainText('150,000원')
  await expect(holding).toBeVisible()
  await investment.click()
  await expect(holding).toBeHidden()
  await investment.click()
  await expect(holding).toBeVisible()
  await expect(summary.getByRole('heading', { name: '주문내역' })).toBeVisible()
  await expect(summary.getByRole('button', { name: /주문내역/ })).toHaveCount(0)
  const rows = panel.getByRole('listitem')
  await expect(rows.first()).toBeVisible()
  await expect(rows).toHaveCount(4)
  await expect(rows.first()).toContainText('2/5주')
  await expect(rows.first()).toContainText('부분 체결')
  await expect(rows.last()).toContainText('미확정')
  await rows.first().getByRole('button', { name: '상세 보기' }).click()
  await expect(rows.first()).toContainText('0000123')
  await expect(rows.first()).toContainText('70,000원')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await panel.getByRole('button', { name: '미체결', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(panel).not.toContainText('0000123')
  await expect(rows.first()).toContainText('부분 체결')
  await panel.getByRole('button', { name: '체결', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('부분 체결')
  await expect(rows.last()).toContainText('체결 완료')
  await rows.last().getByRole('button', { name: '상세 보기' }).click()
  await expect(rows.last()).toContainText('시장가')
  expect(calls()).toBe(1)
  expect(unexpected).toEqual([])
  const report = await new AxeBuilder({ page })
    .include('.account-history')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(report.violations.map((v) => v.id)).toEqual([])
})

test('refresh hides old rows on failure, guards against foreign results and stops on lost access', async ({
  page,
}) => {
  const { panel, set, calls, unexpected } = await historyFixture(page, false)
  await expect(page.getByText('보유 중인 종목이 없어요.')).toBeVisible()
  const refresh = panel.getByRole('button', { name: '새로고침' })
  set(503, { code: 'PAPER_ACCOUNT_PROVIDER_UNAVAILABLE' })
  await refresh.click()
  await expect(panel.getByRole('alert')).toContainText('불러오지 못했어요')
  await expect(panel.getByRole('listitem')).toHaveCount(0)
  set(200, { accountId: account.accountId, date: '2026-12-21', orders: [] })
  await refresh.click()
  await expect(panel).toContainText('오늘 주문 내역이 없어요.')
  set(200, { accountId: draftId, date: '2026-12-21', orders: historyRows })
  await refresh.click()
  await expect(panel.getByRole('alert')).toContainText('불러오지 못했어요')
  await expect(panel).not.toContainText('삼성전자')
  set(403, { code: 'PASSKEY_REQUIRED' })
  await refresh.click()
  await expect(
    panel.getByRole('button', { name: '계좌 다시 확인' }),
  ).toBeVisible()
  expect(calls()).toBe(5)
  expect(unexpected).toEqual([])
})
