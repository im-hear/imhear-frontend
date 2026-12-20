export function formatWon(value: string): string {
  if (!/^-?\d+$/.test(value)) return '확인 필요'
  return `${new Intl.NumberFormat('ko-KR').format(BigInt(value))}원`
}

export function formatTime(value: string): string {
  const time = new Date(value)
  if (Number.isNaN(time.valueOf())) return '기준 시각 확인 필요'
  return `${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(time)} KST`
}
