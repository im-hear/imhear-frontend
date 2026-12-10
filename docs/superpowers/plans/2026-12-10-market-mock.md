# 개발용 시세 목업 계획

목표: BE·DATA 없이 충분한 가상 분봉과 SSE로 종목 상세를 반복 검증한다.
설계: Vite serve의 명시적 mock 모드에만 Node middleware를 등록한다. 5174 포트,
replay-kiwoom-demo/sample=true, 전역 테스트 표시를 사용한다. 실제 DB나 증권사 호출은 없다.
생성기는 고정 입력 시각에 동일 결과를 내고, REST와 SSE는 같은 3초 시계로 가격을 계산한다.
합성 데이터는 연속 24시간이며 실제 거래일·휴장일 재현을 주장하지 않는다.

- [x] DTO 계약·OHLC·기간 집계·시나리오 테스트 작성 후 실패 확인
- [x] 순수 데이터 생성기와 개발 서버의 REST/SSE 구현
- [x] 실행 명령·테스트 표시·정상 모드 격리와 사용법 연결
- [x] 테스트·lint·build, 실제 HTTP와 브라우저 차트 확인

성능: 최대 7일/10,080분 합성을 대표 입력으로 30회 측정한다.
개발용 응답 생성 p95 100ms 미만을 제안 목표로 삼는다. 운영 번들에는 포함하지 않는다.

검증: Vitest 100 통과·성능 opt-in 1 생략. lint/typecheck/build/format 통과.
실제 로컬 HTTP에서 sample quote, snapshot→quote.updated 순서 증가,
미지원 API 404/POST 405를 확인했다. 브라우저에서 1,440/168 봉 표시와
시점 키보드 선택·차트 드래그에 따른 OHLC 변경을 확인했다.
7일 60분 집계: 5회 warmup 후 30회 p95 9.40ms, 최대 9.69ms (로컬 Node).
StockPage gzip 9.18kB, index 56.35kB로 기존과 동일. 운영 데이터 검증은 아니다.
