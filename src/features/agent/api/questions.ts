import { readNews } from './news'
import type { AuthSession } from '@/features/auth/stores/session'
import { AppError, record, request } from '@/lib/http'

export async function askAgent(
  auth: AuthSession,
  query: string,
  signal: AbortSignal,
  symbol?: string,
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
      body: JSON.stringify({ query, symbol }),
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
    : (record(market?.result)?.interpretation ??
      market?.message ??
      record(market?.error)?.detail)
  const news = ['NEWS', 'ANALYSIS', 'DECISION'].includes(String(route.intent))
    ? readNews(result.news, route.symbol)
    : undefined
  if (symbol && route.symbol && symbol !== route.symbol)
    throw new AppError('INVALID_RESPONSE')
  const summary =
    typeof message === 'string'
      ? message
      : typeof route.message === 'string'
        ? route.message
        : ''
  return {
    ...(news ? { citations: news.citations } : {}),
    symbol:
      typeof route.symbol === 'string' && /^\d{6}$/.test(route.symbol)
        ? route.symbol
        : undefined,
    intent: typeof route.intent === 'string' ? route.intent : undefined,
    answer: [summary, news?.answer].filter(Boolean).join(' '),
  }
}
