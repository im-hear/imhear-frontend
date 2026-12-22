import { record } from '@/lib/http'
import { findStock } from '@/features/stock/utils/stockCatalog'

const quoteFacts = new Set([
  'price',
  'previous_close',
  'change_amount',
  'change_rate',
])
const time = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
})
const amount = new Intl.NumberFormat('ko-KR')

export function currentQuoteAnswer(
  route: Record<string, unknown>,
  market: Record<string, unknown> | null | undefined,
): string | undefined {
  if (
    route.intent !== 'MARKET' ||
    market?.status !== 'SUCCESS' ||
    typeof route.symbol !== 'string' ||
    market.symbol !== route.symbol
  )
    return
  const facts = record(market.result)?.facts
  if (!Array.isArray(facts) || !facts.length || facts.length > quoteFacts.size)
    return
  const rows = facts.map(record)
  if (
    !rows.every(
      (row) => typeof row?.name === 'string' && quoteFacts.has(row.name),
    )
  )
    return
  const prices = rows.filter((row) => row?.name === 'price')
  const price = prices[0]
  if (
    prices.length !== 1 ||
    price?.unit !== 'KRW' ||
    typeof price.value !== 'string' ||
    !/^[1-9]\d{0,11}$/.test(price.value) ||
    typeof price.asOf !== 'string'
  )
    return
  const timestamp = Date.parse(price.asOf)
  if (!Number.isFinite(timestamp)) return
  const name = findStock(route.symbol)?.name ?? `종목 ${route.symbol}`
  return `${name} 현재가는 ${amount.format(Number(price.value))}원이에요. 한국 시간 ${time.format(timestamp)} 기준이에요.`
}
