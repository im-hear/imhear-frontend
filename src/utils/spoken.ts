// Values have already passed the market API's safe-integer validation.
export function spokenNumber(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) return '확인 필요'
  if (value === 0) return '영'
  const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
  const units = ['', '십', '백', '천']
  const groups = ['', '만', '억', '조']
  const result: string[] = []
  let remaining = value
  for (let group = 0; remaining > 0; group++) {
    let chunk = remaining % 10000
    remaining = Math.floor(remaining / 10000)
    if (!chunk) continue
    let words = ''
    for (let place = 0; chunk > 0; place++) {
      const digit = chunk % 10
      chunk = Math.floor(chunk / 10)
      if (digit)
        words = `${digit === 1 && place > 0 ? '' : digits[digit]}${units[place]}${words}`
    }
    result.unshift(words + groups[group])
  }
  return result.join(' ')
}

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export function speechDateTime(value: string | number) {
  const parts = partsFormat.formatToParts(new Date(value))
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value)
  const hour = part('hour')
  return {
    day: `${part('year')}년 ${part('month')}월 ${part('day')}일`,
    time: `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시 ${part('minute')}분`,
  }
}
