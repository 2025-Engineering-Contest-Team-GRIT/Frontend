# 한성길라잡이 프론트엔드

공통 지침은 상위 폴더의 `AGENTS.md`와 `../Backend/harness/PLAN.md`에 있다. 두 저장소가 같이 있으면 이곳에서 `python3 ../Backend/harness/run.py status`로 현재 작업을 확인하고 `python3 ../Backend/harness/run.py check`로 양쪽을 검증한다.

- Next.js App Router, React, TypeScript를 사용한다. API의 snake_case 응답과 화면 모델의 변환을 확인한다. 관리자 키나 종정시 로그인 정보는 브라우저에 넣지 않는다.
- 실제 데이터가 없는 상태, 로딩, 인증 만료, 실패, 좁은 화면을 함께 확인한다. 교과목을 보여 줄 때 사용자가 선택한 전공의 이수구분을 사용한다.
- 화면을 변경했다면 빌드 외에 해당 사용자 동작을 직접 재현하고 결과를 기록한다.
- 프론트엔드 저장소만 열려 있으면 여기서 `npm run lint -- src`, `./node_modules/.bin/tsc --noEmit --incremental false`, `npm test -- --runInBand --watchman=false`, `BASE_URL=http://localhost:8080 npm run build`를 실행한다. 통합 검증 가능 여부를 구분해 보고한다.
