# develop → main 병합 이력 복구 (#20)

2026-12-06 기준, 이전 릴리스 #15가 Squash merge되면서 main의 `6f07120`과 develop의 `b4cd95b`가 같은 파일 내용을 서로 다른 커밋으로 기록했다. 그 뒤 develop의 #17·#19 변경을 main에 병합할 때 9개 파일에서 충돌했다.

복구 브랜치는 원격 develop `7dd295b`에서 시작해 main `6f07120`을 병합했다. main의 유일한 고유 일반 커밋이 develop에 이미 포함된 변경과 같은 파일 트리인지 확인했고, 최신 develop 내용을 유지해 충돌을 해소했다. 복구 merge commit의 파일 트리는 기존 develop과 동일하다.

이 동기화 PR은 **Create a merge commit**으로 develop에 병합한다. Squash 또는 Rebase merge로 처리하면 main과 연결한 부모 이력이 사라져 같은 문제가 남는다. 이번 PR은 일반 기능 PR의 Squash 규칙과 구분하는 이력 동기화 작업이다.

동기화 후 develop → main 릴리스 PR을 생성하고 **Create a merge commit**으로 병합한다. 일반 작업 브랜치 → develop 기능 PR은 기존 Squash 규칙을 유지한다. main 직접 푸시와 강제 푸시는 사용하지 않는다.

검증: main·develop 양쪽의 조상이 복구 브랜치에 포함됨, 미해결 충돌 없음, 문서 추가 외 파일 변경 없음, main 대상 merge-tree 충돌 없음을 확인한다. 제품 파일은 기존 검증본과 동일해 제품 테스트를 다시 실행하지 않는다. #19 최종 CI는 단위 58개, 브라우저 60개 통과·1개 조건부 제외, Docker 이미지 빌드 통과였다.
