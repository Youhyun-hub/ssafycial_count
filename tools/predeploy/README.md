# 배포 전 점검

실제 PostgreSQL 엔진(PGlite)에 `schema.sql`, `migration_01.sql`을 그대로 실행한 로컬 DB에 앱을 붙여,
DB 규칙과 화면 숫자를 자동으로 확인한다. PC에 Chrome이 있어야 한다.

터미널 3개를 쓴다.

```bash
# 1) 로컬 DB (매번 빈 상태로 시작한다. 점검을 다시 돌릴 때는 껐다 켠다)
cd tools/predeploy
npm install
node server.mjs ../.. 54321

# 2) 로컬 DB에 연결한 앱 (프로젝트 루트에서)
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=local-test-key npx vite --port 5198

# 3) 점검 실행 (마지막 인자는 화면 캡처를 저장할 폴더)
cd tools/predeploy
mkdir -p out
node check.mjs http://localhost:5198/ http://localhost:54321 out
```

마지막 줄에 `총 35개 중 35개 통과`가 나오면 된다.

확인하는 것: 원본 응답 비공개, 중복 제출 거부, 입력 제약, 집계에 자유 서술 미포함,
응답 수에 따른 화면 전환(10명 미만 비율 숨김, 30명 이상 퀴즈 전환), 화면의 모든 인원·비율이 DB 집계와 일치.

확인하지 못하는 것: Supabase 실시간 구독, 실제 Supabase 프로젝트의 설정과 환경변수.
