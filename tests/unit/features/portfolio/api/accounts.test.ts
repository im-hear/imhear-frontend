import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getBalance,
  getHoldings,
  listAccounts,
} from '@/features/portfolio/api/accounts'

const accountId = '20000000-0000-4000-8000-000000000001'
const account = {
  accountId,
  environment: 'paper',
  source: 'kiwoom-rest',
  currency: 'KRW',
}
const snapshot = { account, fetchedAt: '2026-12-18T08:32:01.123456789Z' }
const balance = {
  cashBalance: '999999999999999999.01234567',
  totalEvaluation: '101',
}
const stock = {
  symbol: '000001',
  name: '테스트',
  quantity: '2',
  orderableQuantity: '1',
  averagePurchasePrice: '4.1',
  currentPrice: '3',
  evaluationAmount: '6',
  profitLoss: '-2.2',
  profitLossRate: '-26.83',
}
const signal = new AbortController().signal
function respond(data: unknown, status = 200) {
  const fetcher = vi.fn().mockResolvedValue(Response.json(data, { status }))
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
afterEach(() => vi.unstubAllGlobals())

describe('paper account reads', () => {
  it('keeps credentials in request headers and strips extra fields', async () => {
    const fetcher = respond([{ ...account, other: 'unexpected' }])
    expect(await listAccounts('test', signal)).toEqual([account])
    const req = fetcher.mock.calls[0]?.[0] as Request
    expect(new URL(req.url).pathname).toBe('/api/v1/accounts')
    expect(req.headers.get('Authorization')).toBe('Bearer test')
    expect(req.cache).toBe('no-store')
  })
  it('accepts unlinked members and empty holdings as distinct results', async () => {
    respond([])
    expect(await listAccounts('test', signal)).toEqual([])
    respond({ ...snapshot, holdings: [] })
    expect((await getHoldings('test', accountId, signal)).holdings).toEqual([])
  })
  it('keeps decimals, negative returns and symbols intact', async () => {
    const fetcher = respond({ ...snapshot, balance })
    expect(await getBalance('test', accountId, signal)).toEqual({
      ...snapshot,
      balance,
    })
    expect((fetcher.mock.calls[0]?.[0] as Request).url).toMatch(
      '/accounts/' + accountId + '/balance',
    )
    respond({ ...snapshot, holdings: [stock] })
    expect(await getHoldings('test', accountId, signal)).toEqual({
      ...snapshot,
      holdings: [stock],
    })
  })
  it('does not select an arbitrary account or accept a live account', async () => {
    for (const data of [
      [account, account],
      [{ ...account, environment: 'live' }],
      [{ ...account, currency: 'USD' }],
      {},
    ]) {
      respond(data)
      await expect(listAccounts('test', signal)).rejects.toMatchObject({
        code: 'INVALID_RESPONSE',
      })
    }
  })
  it('rejects a different account, impossible date or invalid cash value', async () => {
    for (const patch of [
      {
        account: {
          ...account,
          accountId: '20000000-0000-4000-8000-000000000002',
        },
      },
      { fetchedAt: '2026-02-30T00:00:00Z' },
      ...[0, '', '1e3', '-1', null, '0.123456789'].map((cashBalance) => ({
        balance: { ...balance, cashBalance },
      })),
    ]) {
      respond({ ...snapshot, balance, ...patch })
      await expect(getBalance('test', accountId, signal)).rejects.toMatchObject(
        { code: 'INVALID_RESPONSE' },
      )
    }
  })
  it('rejects duplicate and malformed positions as a whole', async () => {
    for (const holdings of [
      [stock, stock],
      [null],
      [{ ...stock, symbol: '1' }],
      [{ ...stock, quantity: '2.5' }],
      [{ ...stock, orderableQuantity: '3' }],
      [{ ...stock, profitLossRate: 'NaN' }],
    ]) {
      respond({ ...snapshot, holdings })
      await expect(
        getHoldings('test', accountId, signal),
      ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    }
  })
  it('prevents path injection, honors cancellation and preserves authorization errors', async () => {
    const fetcher = respond({ code: 'PASSKEY_REQUIRED' }, 403)
    await expect(getBalance('test', '../me', signal)).rejects.toMatchObject({
      code: 'INVALID_ENDPOINT',
    })
    await expect(
      getHoldings('test', accountId, AbortSignal.abort()),
    ).rejects.toMatchObject({ code: 'REQUEST_CANCELLED' })
    expect(fetcher).not.toHaveBeenCalled()
    await expect(listAccounts('test', signal)).rejects.toMatchObject({
      code: 'PASSKEY_REQUIRED',
      status: 403,
    })
  })
})
