const positive = /^[1-9]\d{0,11}$/
const spokenQuantities = new Map([
  ['한', '1'],
  ['두', '2'],
  ['세', '3'],
  ['네', '4'],
  ['다섯', '5'],
  ['여섯', '6'],
  ['일곱', '7'],
  ['여덟', '8'],
  ['아홉', '9'],
  ['열', '10'],
])

type OrderConditions = {
  side: 'buy' | 'sell'
  orderType?: 'MARKET' | 'LIMIT'
  limitPrice?: string
  quantity?: string
}

export const cancelsOrderContext = (query: string) =>
  /아니|않|말고|금지|취소|말아|대신|빼고|하지\s*마/.test(
    query.normalize('NFKC'),
  )

export function orderHandoff(query: string, previous?: OrderConditions) {
  const text = query.normalize('NFKC')
  if (
    cancelsOrderContext(text) ||
    /\d\s*[~–-]\s*\d|\d\s*[억만천백십]\s*[\d일이삼사오육칠팔구]/.test(text)
  )
    return
  const buy = /매수|구매|(?:^|[\s\p{P}])(?:담|사)고\s*싶/u.test(text)
  const sell = /매도|(?:^|[\s\p{P}])팔고\s*싶/u.test(text)
  const market = /시장가/.test(text)
  const limit = /지정가/.test(text)
  if ((buy && sell) || (market && limit)) return

  const quantities = [
    ...text.matchAll(
      /(?:(?<![\d.,+-])([\d,]+)|(?<![\p{L}\p{N}])(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열))\s*주(?=(?:를|을|로|와|과|또는)?(?:[^\p{L}\p{N}]|$))/gu,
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
  const quantityText = quantities[0]?.[1] ?? quantities[0]?.[2]
  const adjacentNumbers =
    /(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s+(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*주/
  const quantity =
    quantityText &&
    !/(?:정도|쯤|가량|최소|최대|이상|이하|미만|초과|[~–])/u.test(text) &&
    !adjacentNumbers.test(text)
      ? (spokenQuantities.get(quantityText) ?? parse(quantityText))
      : undefined
  const price = prices[0] ? parse(prices[0][1]!) : undefined
  const unit = prices[0]?.[2]
  const won = price
    ? price + (unit === '만' ? '0000' : unit === '천' ? '000' : '')
    : ''
  const explicitPrice = positive.test(won) ? won : undefined
  const explicitSide = sell ? 'sell' : buy ? 'buy' : undefined
  const side = explicitSide ?? previous?.side
  if (!side) return
  if (
    !explicitSide &&
    (!previous || (!quantity && !market && !limit && !explicitPrice))
  )
    return
  if (
    !explicitSide &&
    /뭐|무엇|차이|뜻|설명|뉴스|공시|차트|보유|조회|시세|분석/.test(text)
  )
    return
  const inherit =
    previous &&
    (!explicitSide ||
      (explicitSide === previous.side && /그럼|바꿔|수정|변경|정정/.test(text)))
      ? previous
      : undefined
  const orderType = market ? 'MARKET' : limit ? 'LIMIT' : inherit?.orderType
  if (
    inherit &&
    ((quantities.length && !quantity) ||
      (explicitPrice && orderType === 'MARKET'))
  )
    return
  const limitPrice =
    orderType === 'LIMIT' ? (explicitPrice ?? inherit?.limitPrice) : undefined
  const conditions: OrderConditions = {
    side,
    orderType,
    limitPrice,
    quantity: quantity ?? inherit?.quantity,
  }
  const params = new URLSearchParams({ side, handoff: '1' })
  if (conditions.quantity) params.set('quantity', conditions.quantity)
  if (orderType) params.set('orderType', orderType)
  if (limitPrice) params.set('limitPrice', limitPrice)
  return { side, params, conditions }
}
