import { createApp, h } from 'vue'
import { expect, it, vi, afterEach } from 'vitest'
import {
  authSessionKey,
  createAuthSession,
} from '@/features/auth/stores/session'
import { usePortfolio } from '@/features/portfolio/composables/usePortfolio'
import * as api from '@/features/portfolio/api/accounts'

const account: api.AccountSummary = {
  accountId: '20000000-0000-4000-8000-000000000001',
  environment: 'paper',
  source: 'kiwoom-rest',
  currency: 'KRW',
}
const tokens = {
  member: {
    id: 'one',
    displayName: '',
    email: '',
    investmentProfileConsent: false,
  },
  accessToken: 'fixture',
  expiresAt: '2099-01-01T00:00:00Z',
}
afterEach(() => vi.restoreAllMocks())
it('clears balances immediately and ignores late holdings on account change or logout', async () => {
  const auth = createAuthSession()
  auth.accept(tokens)
  let resolve!: (data: api.AccountHoldings) => void
  const promise = new Promise<api.AccountHoldings>((done) => {
    resolve = done
  })
  vi.spyOn(api, 'listAccounts')
    .mockResolvedValueOnce([account])
    .mockResolvedValue([])
  vi.spyOn(api, 'getBalance').mockResolvedValue({
    account,
    fetchedAt: '2026-01-01T00:00:00Z',
    balance: { cashBalance: '900', totalEvaluation: '999' },
  })
  const read = vi.spyOn(api, 'getHoldings').mockReturnValue(promise)
  let view!: ReturnType<typeof usePortfolio>
  const app = createApp({
    setup() {
      view = usePortfolio(true)
      return () => h('div')
    },
  })
  app.provide(authSessionKey, auth)
  app.mount(document.createElement('div'))
  try {
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce())
    expect(view.balance.value?.balance.cashBalance).toBe('900')
    auth.accept({ ...tokens, member: { ...tokens.member, id: 'two' } })
    expect(read.mock.calls[0][2].aborted).toBe(true)
    expect(view.balance.value).toBeUndefined()
    resolve({ account, fetchedAt: '2026-01-01T00:00:00Z', holdings: [] })
    await vi.waitFor(() => expect(view.state.value).toBe('unlinked'))
    expect(view.positions.value).toBeUndefined()
    auth.clearLocal()
    expect(view.state.value).toBe('login')
  } finally {
    app.unmount()
  }
})
