import { MarketApiError, type QuoteView } from '@/features/stock/api/market.api'

// No wall-clock sorting: different trades can share the same JS millisecond.
export function newerQuote(
  current: QuoteView | null,
  next: QuoteView,
): QuoteView {
  if (!current) return next
  if (current.symbol !== next.symbol || current.dataset !== next.dataset)
    throw new MarketApiError('QUOTE_CONTEXT_CHANGED')
  // Older KIS trades may legitimately omit cumulative volume/orderKey.
  if (
    current.source === 'kis-ticks' &&
    next.source === 'kis-ticks' &&
    (!current.orderKey || !next.orderKey)
  ) {
    return Date.parse(next.asOf!) >= Date.parse(current.asOf!) &&
      Date.parse(next.receivedAt) >= Date.parse(current.receivedAt)
      ? next
      : current
  }
  if (current.orderKey) {
    if (!next.orderKey || next.orderKey < current.orderKey) return current
    if (next.orderKey === current.orderKey) {
      if (
        next.price !== current.price ||
        next.sourceEventId !== current.sourceEventId ||
        next.asOf !== current.asOf
      )
        throw new MarketApiError('QUOTE_ORDER_CONFLICT')
      return current
    }
  } else if (
    !next.orderKey &&
    Date.parse(next.receivedAt) < Date.parse(current.receivedAt)
  )
    return current
  return next
}
export function ageQuote(
  quote: QuoteView | null,
  now: number,
): QuoteView | null {
  if (!quote || quote.sample || !quote.asOf) return quote
  const age = now - Date.parse(quote.asOf)
  const status =
    age < 0 ? 'future' : age > quote.maxAgeSeconds * 1000 ? 'stale' : 'fresh'
  return status === quote.status ? quote : { ...quote, status }
}
