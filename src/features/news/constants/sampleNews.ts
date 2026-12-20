export type NewsItem = {
  id: string
  title: string
  category: string
  minutes: string
  summary: string
}
export const news: NewsItem[] = [
  {
    id: 'semiconductor',
    title: '반도체 산업, 어떤 지표를 살펴봐야 할까요?',
    category: '반도체',
    minutes: '3분 읽기',
    summary:
      '반도체 기업을 살펴볼 때는 제품 수요와 공급, 재고, 설비 투자 계획을 함께 확인해요. 하나의 지표만으로 주가의 방향을 단정하기는 어려워요. 이 글은 화면 구성을 위한 교육용 예시이며 실제 뉴스나 투자 조언이 아니에요.',
  },
  {
    id: 'disclosure',
    title: '공시에서 실적을 확인하는 방법',
    category: '투자 기초',
    minutes: '2분 읽기',
    summary:
      '기업이 발표하는 공시에서는 매출과 영업이익, 비교 기간을 함께 읽어보세요. 추정치와 확정치를 구분하고 실제 원문을 확인하는 습관이 중요해요. 공시 원문을 읽는 연습을 위한 교육용 예시예요.',
  },
  {
    id: 'market',
    title: '주가와 거래량을 함께 읽어보세요',
    category: '시장 이해',
    minutes: '4분 읽기',
    summary:
      '거래량은 일정 기간 거래된 주식 수를 말해요. 가격 변화와 거래량은 서로 다른 정보예요. 이 예시는 금융 용어를 설명하며 실제 종목 추천이나 현재 시장의 분석을 제공하지 않아요.',
  },
]
