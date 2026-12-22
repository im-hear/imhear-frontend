const positive = /^[1-9]\d{0,11}$/

export function orderHandoff(query: string) {
  const text = query.normalize('NFKC')
  if (
    /아니|않|말고|금지|취소|말아|대신|빼고|하지\s*마|\d\s*[~–-]\s*\d|\d\s*[억만천백십]\s*[\d일이삼사오육칠팔구]/.test(
      text,
    )
  )
    return
  const buy = /매수|구매/.test(text)
  const sell = /매도/.test(text)
  const market = /시장가/.test(text)
  const limit = /지정가/.test(text)
  if (buy === sell || (market && limit)) return

  const quantities = [
    ...text.matchAll(
      /(?<![\d.,+-])([\d,]+)\s*주(?=(?:를|을|로|와|과|또는|씩)?(?:[^\p{L}\p{N}]|$))/gu,
    ),
  ]
  const prices = [
    ...text.matchAll(
      /(?<![\d.,+-])([\d,]+)\s*(만|천)?\s*원(?=(?:으로|에|을|과|와|또는)?(?:[^\p{L}\p{N}]|$))/gu,
    ),
  ]
  const parse = (value: string) => {
    if (value.includes(',') && !/^[1-9]\d{0,2}(,\d{3})+$/.test(value)) return
    const normalized = value.replaceAll(',', '')
    return positive.test(normalized) ? normalized : undefined
  }
  if (quantities.length > 1 || prices.length > 1 || (market && prices.length))
    return
  const side: 'sell' | 'buy' = sell ? 'sell' : 'buy'
  const params = new URLSearchParams({ side, handoff: '1' })
  const quantity = quantities[0] ? parse(quantities[0][1]!) : undefined
  const price = prices[0] && limit ? parse(prices[0][1]!) : undefined
  const unit = prices[0]?.[2]
  const won = price
    ? price + (unit === '만' ? '0000' : unit === '천' ? '000' : '')
    : ''
  const limitPrice = positive.test(won) ? won : undefined
  if (quantity) params.set('quantity', quantity)
  if (market || limit) params.set('orderType', market ? 'MARKET' : 'LIMIT')
  if (limitPrice) params.set('limitPrice', limitPrice)
  return { side, params }
}
