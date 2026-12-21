import { AppError, record, request } from '@/lib/http'

export type AccountSummary = {
  accountId: string
  environment: 'paper'
  source: 'kiwoom-rest'
  currency: 'KRW'
}
type Snapshot = { account: AccountSummary; fetchedAt: string }
export type AccountBalance = Snapshot & {
  balance: { cashBalance: string; totalEvaluation: string }
}
export type Holding = {
  symbol: string
  name: string
  quantity: string
  orderableQuantity: string
  averagePurchasePrice: string
  currentPrice: string
  evaluationAmount: string
  profitLoss: string
  profitLossRate: string
}
export type AccountHoldings = Snapshot & { holdings: Holding[] }

const base = '/api/v1/accounts'
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/
function invalid(): never {
  throw new AppError('INVALID_RESPONSE', 200)
}

function summary(value: unknown): AccountSummary {
  const row = record(value)
  if (
    !row ||
    typeof row.accountId !== 'string' ||
    !uuid.test(row.accountId) ||
    row.environment !== 'paper' ||
    row.source !== 'kiwoom-rest' ||
    row.currency !== 'KRW'
  )
    invalid()
  return {
    accountId: row.accountId,
    environment: row.environment,
    source: row.source,
    currency: row.currency,
  }
}

function snapshot(row: Record<string, unknown>, accountId: string): Snapshot {
  const account = summary(row.account)
  const { fetchedAt } = row
  if (
    account.accountId !== accountId ||
    typeof fetchedAt !== 'string' ||
    !instant.test(fetchedAt) ||
    !Number.isFinite(Date.parse(fetchedAt)) ||
    new Date(fetchedAt).toISOString().slice(0, 19) !== fetchedAt.slice(0, 19)
  )
    invalid()
  return { account, fetchedAt }
}

// Keep BigDecimal.toPlainString() precision, including fractional KRW.
function decimal(value: unknown, signed = false): string {
  if (
    typeof value !== 'string' ||
    !/^-?\d{1,18}(?:\.\d{1,8})?$/.test(value) ||
    (!signed && value.startsWith('-'))
  )
    invalid()
  return value
}

function holding(value: unknown): Holding {
  const row = record(value)
  if (
    !row ||
    typeof row.symbol !== 'string' ||
    !/^\d{6}$/.test(row.symbol) ||
    typeof row.name !== 'string' ||
    !row.name.trim()
  )
    invalid()
  const quantity = decimal(row.quantity)
  const orderableQuantity = decimal(row.orderableQuantity)
  if (
    quantity.includes('.') ||
    orderableQuantity.includes('.') ||
    BigInt(orderableQuantity) > BigInt(quantity)
  )
    invalid()
  return {
    symbol: row.symbol,
    name: row.name,
    quantity,
    orderableQuantity,
    averagePurchasePrice: decimal(row.averagePurchasePrice),
    currentPrice: decimal(row.currentPrice),
    evaluationAmount: decimal(row.evaluationAmount),
    profitLoss: decimal(row.profitLoss, true),
    profitLossRate: decimal(row.profitLossRate, true),
  }
}

function options(token: string, signal: AbortSignal) {
  return { headers: { Authorization: 'Bearer ' + token }, signal }
}

export async function listAccounts(
  token: string,
  signal: AbortSignal,
): Promise<AccountSummary[]> {
  const rows = await request(base, options(token, signal))
  if (!Array.isArray(rows) || rows.length > 1) invalid()
  return rows.map(summary)
}

async function read(
  token: string,
  accountId: string,
  signal: AbortSignal,
  kind: 'balance' | 'holdings',
) {
  if (!uuid.test(accountId)) throw new AppError('INVALID_ENDPOINT')
  // Kiwoom serializes reads per account. Allow four seconds of lock wait and 28 seconds of reads.
  const value = await request(base + '/' + accountId + '/' + kind, {
    ...options(token, signal),
    timeoutMs: 32000,
  })
  return record(value) ?? invalid()
}

export async function getBalance(
  token: string,
  accountId: string,
  signal: AbortSignal,
): Promise<AccountBalance> {
  const row = await read(token, accountId, signal, 'balance')
  const balance = record(row.balance) ?? invalid()
  return {
    ...snapshot(row, accountId),
    balance: {
      cashBalance: decimal(balance.cashBalance),
      totalEvaluation: decimal(balance.totalEvaluation),
    },
  }
}

export async function getHoldings(
  token: string,
  accountId: string,
  signal: AbortSignal,
): Promise<AccountHoldings> {
  const row = await read(token, accountId, signal, 'holdings')
  const meta = snapshot(row, accountId)
  if (!Array.isArray(row.holdings) || row.holdings.length > 10000) invalid()
  const holdings = row.holdings.map(holding)
  if (new Set(holdings.map((item) => item.symbol)).size !== holdings.length)
    invalid()
  return { ...meta, holdings }
}
