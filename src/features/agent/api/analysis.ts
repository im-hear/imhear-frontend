import type { AuthSession } from '@/features/auth/stores/session'
import { AppError, record, request } from '@/lib/http'

export function parseAnalysis(raw: unknown, symbol: string) {
  const row = record(raw)
  if (
    !row ||
    row.symbol !== symbol ||
    typeof row.answer !== 'string' ||
    !row.answer.trim() ||
    row.answer.length > 2000
  )
    throw new AppError('INVALID_RESPONSE')
  const { status, horizon, sourceRef, asOf, answer } = row
  if (
    status === 'CLARIFY' &&
    horizon == null &&
    sourceRef == null &&
    asOf == null
  )
    return { status, answer } as const
  if (horizon !== 'recent' && horizon !== 'quarter' && horizon !== 'year')
    throw new AppError('INVALID_RESPONSE')
  if (status === 'INSUFFICIENT_EVIDENCE' && sourceRef == null && asOf == null)
    return { status, answer } as const
  const interval = { recent: 'DAY', quarter: 'WEEK', year: 'MONTH' }[horizon]
  if (
    (status !== 'SUCCESS' && status !== 'PARTIAL') ||
    typeof sourceRef !== 'string' ||
    !new RegExp(
      '^[a-zA-Z0-9._-]{1,100}:' +
        symbol +
        ':' +
        interval +
        ':[0-9]{4}-[0-9]{2}-[0-9]{2}:[0-9]{4}-[0-9]{2}-[0-9]{2}$',
    ).test(sourceRef) ||
    typeof asOf !== 'string' ||
    !Number.isFinite(Date.parse(asOf))
  )
    throw new AppError('INVALID_RESPONSE')
  const unit = { recent: '일봉', quarter: '주봉', year: '월봉' }[horizon]
  const at = new Date(asOf).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
  return {
    status,
    answer,
    evidence:
      unit +
      ' · ' +
      sourceRef.split(':')[0] +
      ' · 수집 기준 ' +
      at +
      ' (한국 시간)',
  } as const
}

export async function analyze(
  auth: AuthSession,
  symbol: string,
  query: string,
  signal: AbortSignal,
) {
  await auth.restore()
  signal.throwIfAborted()
  const raw = await auth.writePrivate((token, csrf) =>
    request('/api/v1/agent/market/analysis', {
      method: 'POST',
      signal,
      timeoutMs: 32000,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrf,
      },
      body: JSON.stringify({ symbol, query }),
    }),
  )
  return parseAnalysis(raw, symbol)
}
