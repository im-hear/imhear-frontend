const destinations = {
  HOME: { label: '홈 보기', to: '/home' },
  SEARCH: { label: '종목 검색', to: '/search' },
  WATCHLIST: { label: '관심종목 보기', to: '/watchlist' },
  ASSETS: { label: '내 자산 보기', to: '/assets' },
  ORDERS: { label: '주문 내역 보기', to: '/orders' },
  NOTIFICATIONS: { label: '알림 보기', to: '/notifications' },
  PROFILE: { label: '프로필 보기', to: '/profile' },
  SETTINGS: { label: '보기 설정 열기', to: '/settings' },
  SECURITY: { label: '계정 보안 열기', to: '/security' },
  LOGIN: { label: '로그인', to: '/login' },
  SIGNUP: { label: '회원가입', to: '/signup' },
  RECOVER: { label: '비밀번호 찾기', to: '/recover' },
} as const

export function documentLink(kind: 'NEWS' | 'DISCLOSURES', symbol?: string) {
  const params = new URLSearchParams({
    type: kind === 'NEWS' ? 'news' : 'disclosures',
  })
  if (symbol && /^\d{6}$/.test(symbol)) params.set('symbol', symbol)
  return {
    label: kind === 'NEWS' ? '뉴스 보기' : '공시 보기',
    to: `/news?${params}`,
  }
}

export function navigationLink(destination?: string, symbol?: string) {
  if (destination === 'STOCK')
    return symbol && /^\d{6}$/.test(symbol)
      ? { label: '종목 상세 보기', to: `/stocks/${symbol}` }
      : undefined
  if (destination === 'NEWS' || destination === 'DISCLOSURES')
    return documentLink(destination, symbol)
  if (destination && Object.hasOwn(destinations, destination))
    return destinations[destination as keyof typeof destinations]
}

export function publicAccountLink(question: string) {
  const compact = question.normalize('NFKC').replace(/\s+/g, '')
  if (/아니|않|말고|취소|하지마/.test(compact)) return
  if (/비밀번호(?:를)?(?:찾|잊|재설정)|계정복구/.test(compact))
    return destinations.RECOVER
  if (/회원가입|가입화면/.test(compact)) return destinations.SIGNUP
  if (/로그인/.test(compact)) return destinations.LOGIN
}
