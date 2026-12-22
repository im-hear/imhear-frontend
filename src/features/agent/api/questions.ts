import type { AuthSession } from '@/features/auth/stores/session'
import { AppError, record, request } from '@/lib/http'
import { currentQuoteAnswer } from '../utils/currentQuoteAnswer'
import type { HistoryEntry } from '../utils/history'

export async function askAgent(
  auth: AuthSession,
  query: string,
  signal: AbortSignal,
  history?: HistoryEntry[],
) {
  const body = await auth.writePrivate((token, csrf) =>
    request('/api/v1/agent/questions', {
      method: 'POST',
      signal,
      timeoutMs: 35000,
      headers: {
        Authorization: 'Bearer ' + token,
        'X-CSRF-TOKEN': csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(history?.length ? { query, history } : { query }),
    }),
  )
  const result = record(body)
  const route = record(result?.route)
  if (!result || !route) throw new AppError('INVALID_RESPONSE')
  const decision = record(result.decision)
  const market = record(result.market)
  const message = decision
    ? (record(decision.result)?.reasonSummary ??
      decision.message ??
      record(decision.error)?.detail)
    : (currentQuoteAnswer(route, market) ??
      record(market?.result)?.interpretation ??
      market?.message ??
      record(market?.error)?.detail)
  return {
    symbol:
      typeof route.symbol === 'string' && /^\d{6}$/.test(route.symbol)
        ? route.symbol
        : undefined,
    intent: typeof route.intent === 'string' ? route.intent : undefined,
    ...(typeof route.destination === 'string'
      ? { destination: route.destination }
      : {}),
    ...(record(decision?.error) || record(market?.error)
      ? { historyExcluded: true }
      : {}),
    answer:
      typeof message === 'string'
        ? message
        : typeof route.message === 'string'
          ? route.message
          : '',
  }
}
