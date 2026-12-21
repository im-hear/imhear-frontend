// API에서 검증된 십진 문자열의 소수부와 큰 정수를 그대로 보존한다.
export function formatDecimal(value: string) {
  const [whole, fraction] = value.split('.')
  const grouped = BigInt(whole!).toLocaleString('ko-KR')
  const sign = value.startsWith('-') && grouped === '0' ? '-' : ''
  return sign + grouped + (fraction ? '.' + fraction : '')
}
