# 그래서 SSAFY를 세어봤습니다 — 16기 편

SSAFYcial 전국 확장 설문용 인터랙티브 웹앱입니다.

> SSAFY 16기 전 캠퍼스 대상 설문을 게임형 웹앱으로 만들어 배포·운영했습니다.
> 2026년 11월 18일 오픈 · 첫날 76명 · 11월 21일 기준 99명 응답 (16기 약 900명 대상)

![결과 화면](docs/images/db-04-result-live.png)

- React + Vite
- Supabase (응답 저장 / RLS / RPC / Realtime)
- Netlify 배포 (https://ssafycialcount.netlify.app)
- 한 화면 한 질문, 큰 색깔 타일, 훅훅 넘어가는 Kahoot 계열 게임 UX
- 설문 → 맞혀보기 퀴즈 → "나는 어떤 양?" 결과 카드(이미지 저장·공유)
- 9월 서울 7반 파일럿(종료)은 집계 숫자만 `src/data/pilot_summary.json`에 포함

제품 방향과 지켜야 할 규칙은 `AGENTS.md`에 있습니다.

## 1. 로컬에서 먼저 보기

```bash
npm install
npm run dev
```

`.env`가 없으면 **DEMO MODE**로 실행됩니다. 데모 데이터로 전체 UI와 결과 화면을 확인할 수 있습니다.

## 2. Supabase 연결

Supabase 프로젝트에서 SQL Editor를 열고 다음 순서로 실행합니다.

1. `schema.sql`
2. `migration_01.sql`

그다음 프로젝트 루트에 `.env` 파일을 만들고 `.env.example`을 참고해 값을 넣습니다.

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

> `service_role` 키는 절대 프론트엔드에 넣지 마세요. 브라우저에는 anon key만 사용합니다.

## 3. 9월 파일럿 데이터

9월 7반 응답 21건은 집계 숫자만 `src/data/pilot_summary.json`에 들어 있어 DB에 import할 필요가 없습니다. 초반 맞혀보기 퀴즈와 결과 화면의 "9월 7반 기록"에 쓰입니다.

원본 응답 CSV에는 한 줄 응답 원문이 있으므로 저장소 밖에 따로 보관하고, 저장소와 배포물에는 올리지 않습니다(`*.csv`는 `.gitignore`에도 포함).

## 4. Netlify 배포

1. Build command: `npm run build`
2. Publish directory: `dist`
3. Site configuration → Environment variables에 아래 2개 등록
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (예전 이름 `VITE_SUPABASE_ANON_KEY`도 동작)
4. Deploy

`netlify.toml`이 포함되어 있어서 기본 빌드 설정은 자동 인식됩니다.

## 5. 오픈 직전 체크

`migration_01.sql` 맨 아래의 테스트 초기화 3줄 주석을 **오픈 직전에만** 풀어 실행합니다.

```sql
delete from public.responses where survey_round = 'nationwide_oct';
delete from public.events;
update public.live_stats set n = 0;
```

그 뒤:

```sql
select * from public.live_stats;
```

모든 캠퍼스가 0인지 확인하세요.

## 6. 데이터 해석 주의

- Q2는 "우리 반 교육생의 공부량 예상"
- Q3는 "나의 최근 일주일 자기보고 공부량"

따라서 결과에서 "남들이 실제보다 몇 시간 더 공부한다고 착각했다"라고 표현하면 안 됩니다.

안전한 표현 예:

응답자의 N%는 자신보다 다른 교육생이 더 높은 공부시간 구간에 있을 것이라고 예상했습니다.

또한 공부시간은 구간형 데이터라 `3~4시간 - 1~2시간 = 2시간 차이`처럼 정확한 시간 차이를 계산하지 않습니다.

## 7. 세션 / 익명성

브라우저 `localStorage`에 무작위 UUID를 저장해:

- 같은 세션의 중복 제출 방지
- 방문 → 시작 → 완료 → 결과 조회 퍼널 분석

에만 사용합니다. 이름, 이메일, SSAFY 계정은 수집하지 않습니다.

## 8. 배포 전 자동 점검

`tools/predeploy/`는 실제 PostgreSQL 엔진(PGlite)에 `schema.sql`, `migration_01.sql`을 그대로 실행한 로컬 DB에 앱을 붙여 35개 항목을 확인합니다.

- 원본 응답 비공개, 중복 제출 거부, 입력 제약, 집계에 자유 서술 미포함
- 응답 수에 따른 화면 전환 (10명 미만 비율 숨김, 30명 이상 퀴즈 전환)
- 응답 2명·13명·37명 상태에서 화면의 모든 인원·비율이 DB 집계와 일치

실행 방법은 `tools/predeploy/README.md`, 작업 과정은 `logs/`에 있습니다.

## 9. 주요 파일

- `src/data/questions.json`: 문항/선택지 단일 소스
- `src/lib/survey.js`: 조건부 문항, validation, DB payload 변환
- `src/lib/api.js`: Supabase 저장/집계/Realtime
- `src/lib/quiz.js`: 맞혀보기 문제 생성(파일럿/전국 출제 기준)
- `src/lib/result.js`: 결과 유형, "나와 같은 답" 비율 계산
- `src/lib/shareCard.js`: 공유용 카드 이미지
- `src/App.jsx`: 전체 화면 흐름
- `src/components/`: 설문(Survey), 맞혀보기(Quiz), 결과(Results)
- `src/styles.css`: 게임 스타일 디자인
- `schema.sql`, `migration_01.sql`: Supabase DB
- `tools/predeploy/`: 배포 전 자동 점검
