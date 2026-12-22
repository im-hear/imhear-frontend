import type AppIcon from '@/components/ui/AppIcon.vue'
import type ThreeDIcon from '@/components/common/ThreeDIcon.vue'

export type ActionIcon =
  | { kind: InstanceType<typeof ThreeDIcon>['$props']['kind'] }
  | { name: InstanceType<typeof AppIcon>['$props']['name'] }

export type ResultLink = {
  label: string
  to: string
  title?: string
  answer?: string
  icon?: ActionIcon
}

const destinations = {
  HOME: {
    title: '홈',
    label: '홈 보기',
    to: '/home',
    answer: '홈에서 시장 흐름과 최신 소식을 한눈에 확인할 수 있어요.',
    icon: { name: 'House' },
  },
  SEARCH: {
    title: '종목 검색',
    label: '검색 화면 열기',
    to: '/search',
    answer: '종목 이름이나 종목 코드로 원하는 종목을 찾아보세요.',
    icon: { name: 'Search' },
  },
  WATCHLIST: {
    title: '관심종목',
    label: '관심종목 보기',
    to: '/watchlist',
    answer: '저장한 관심종목과 각 종목의 최신 시세를 확인해 보세요.',
    icon: { name: 'Star' },
  },
  ASSETS: {
    title: '내 자산',
    label: '내 자산 보기',
    to: '/assets',
    answer: '연결된 모의계좌의 잔고와 보유 종목을 확인할 수 있어요.',
    icon: { kind: 'wallet' },
  },
  ORDERS: {
    title: '주문·체결 내역',
    label: '주문 내역 보기',
    to: '/orders',
    answer: '보낸 모의주문의 접수 상태와 확인된 체결 내역을 살펴보세요.',
    icon: { name: 'ListChecks' },
  },
  NOTIFICATIONS: {
    title: '알림',
    label: '알림 보기',
    to: '/notifications',
    answer: '받은 알림과 알림 설정을 확인할 수 있어요.',
    icon: { kind: 'bell' },
  },
  PROFILE: {
    title: '내 프로필',
    label: '프로필 보기',
    to: '/profile',
    answer: '내 프로필에서 계정 정보와 자주 찾는 메뉴를 확인해 보세요.',
    icon: { kind: 'profile' },
  },
  SETTINGS: {
    title: '보기 설정',
    label: '보기 설정 열기',
    to: '/settings',
    answer: '글자 크기, 화면 테마, 음성 안내를 원하는 방식으로 바꿀 수 있어요.',
    icon: { kind: 'settings' },
  },
  SECURITY: {
    title: '계정 보안',
    label: '계정 보안 열기',
    to: '/security',
    answer: '계정 보안에서 패스키와 복구 수단을 관리할 수 있어요.',
    icon: { kind: 'shield' },
  },
  LOGIN: {
    title: '로그인',
    label: '로그인',
    to: '/login',
    answer: '로그인 화면에서 이메일이나 등록한 패스키로 들어갈 수 있어요.',
    icon: { kind: 'passkey' },
  },
  SIGNUP: {
    title: '회원가입',
    label: '회원가입',
    to: '/signup',
    answer: '회원가입 화면에서 새 계정을 만들 수 있어요.',
    icon: { kind: 'profile' },
  },
  RECOVER: {
    title: '비밀번호 찾기',
    label: '비밀번호 찾기',
    to: '/recover',
    answer: '가입한 이메일을 확인하고 비밀번호를 다시 설정할 수 있어요.',
    icon: { name: 'Mail' },
  },
} as const satisfies Record<string, ResultLink>

export function documentLink(
  kind: 'NEWS' | 'DISCLOSURES',
  symbol?: string,
): ResultLink {
  const params = new URLSearchParams({
    type: kind === 'NEWS' ? 'news' : 'disclosures',
  })
  if (symbol && /^\d{6}$/.test(symbol)) params.set('symbol', symbol)
  return {
    title: kind === 'NEWS' ? '뉴스' : '공시',
    label: kind === 'NEWS' ? '뉴스 보기' : '공시 보기',
    to: `/news?${params}`,
    answer:
      kind === 'NEWS'
        ? '뉴스 화면에서 기사와 출처를 확인할 수 있어요.'
        : '공시 화면에서 최신 공시와 원문을 확인할 수 있어요.',
    icon: { kind: kind === 'NEWS' ? 'news' : 'disclosure' },
  }
}

export function navigationLink(
  destination?: string,
  symbol?: string,
): ResultLink | undefined {
  if (destination === 'STOCK')
    return symbol && /^\d{6}$/.test(symbol)
      ? {
          title: '종목 상세',
          label: '종목 상세 보기',
          to: `/stocks/${symbol}`,
          answer: '종목 상세에서 현재가, 차트, 관련 소식을 확인할 수 있어요.',
          icon: { kind: 'chart' },
        }
      : undefined
  if (destination === 'NEWS' || destination === 'DISCLOSURES')
    return documentLink(destination, symbol)
  if (destination && Object.hasOwn(destinations, destination))
    return destinations[destination as keyof typeof destinations]
}

export function publicAccountLink(question: string): ResultLink | undefined {
  const compact = question.normalize('NFKC').replace(/\s+/g, '')
  if (/아니|않|말고|취소|하지마/.test(compact)) return
  if (/비밀번호(?:를)?(?:찾|잊|재설정)|계정복구/.test(compact))
    return destinations.RECOVER
  if (/회원가입|가입화면/.test(compact)) return destinations.SIGNUP
  if (/로그인/.test(compact)) return destinations.LOGIN
}
