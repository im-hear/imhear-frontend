import type { Message } from '../stores/conversation'
import { findStock } from '@/features/stock/utils/stockCatalog'

export function followUpSuggestions(message: Message) {
  if (
    !message.answer ||
    message.tools.some(
      ({ state }) => state === 'running' || state === 'stopped',
    )
  )
    return []
  const path = message.link?.to.split('?')[0]
  const symbol =
    message.symbol && /^\d{6}$/.test(message.symbol)
      ? message.symbol
      : undefined
  const stock = symbol ? (findStock(symbol)?.name ?? symbol) : undefined
  if (message.orderSide || path?.startsWith('/order/') || path === '/orders')
    return [
      { label: '내 자산', question: '내 자산 화면 열어줘' },
      { label: '주문 내역', question: '모의주문 내역 보여줘' },
      ...(stock
        ? [{ label: '현재가', question: `${stock} 현재가 알려줘` }]
        : []),
    ]
  if (path === '/settings' || path === '/notifications')
    return path === '/settings'
      ? [
          { label: '알림', question: '알림 화면 열어줘' },
          { label: '계정 보안', question: '계정 보안 설정 열어줘' },
        ]
      : [
          { label: '관심종목', question: '관심종목 화면 열어줘' },
          { label: '설정', question: '보기 설정 화면 열어줘' },
        ]
  if (path === '/assets')
    return [
      { label: '주문 내역', question: '모의주문 내역 보여줘' },
      { label: '관심종목', question: '관심종목 화면 열어줘' },
    ]
  if (
    path &&
    ['/login', '/signup', '/profile', '/security', '/recover'].includes(path)
  )
    return [
      { label: '설정', question: '보기 설정 화면 열어줘' },
      { label: '비밀번호 찾기', question: '비밀번호를 잊었어요' },
    ]
  if (stock)
    return path === '/news'
      ? [
          { label: '현재가', question: `${stock} 현재가 알려줘` },
          { label: '한 달 흐름', question: `${stock} 최근 한 달 흐름 알려줘` },
        ]
      : [
          { label: '뉴스·공시', question: `${stock} 뉴스와 공시 알려줘` },
          { label: '한 달 흐름', question: `${stock} 최근 한 달 흐름 알려줘` },
        ]
  return [
    { label: '종목 검색', question: '종목 검색 화면 열어줘' },
    { label: '관심종목', question: '관심종목 화면 열어줘' },
    { label: '설정', question: '보기 설정 화면 열어줘' },
  ]
}
