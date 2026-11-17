# Start here in Codex

게임 스타일 화면은 완성돼 있고 DEMO MODE로 끝까지 동작한다. Codex에서 남은 일은 **백엔드 연결과 배포**다.

## 1. 먼저 확인
> Read AGENTS.md first and treat it as the product brief. Run the app locally (`npm install && npm run dev`) and play through the whole flow in the built-in browser at mobile width. Do not redesign the UI. Do not change survey wording, option codes, or the data contract.

## 2. 백엔드 연결 (ChatGPT Sites 내장 DB를 쓸 경우)
> Re-implement only the four functions in `src/lib/api.js` (`submitResponse`, `fetchSummary`, `fetchLiveStats`, `subscribeLiveStats`) plus `logEvent` on top of the Sites built-in database. Follow the "Backend contract" section of AGENTS.md exactly. Port the constraints from `schema.sql` and `migration_01.sql`: one submission per session_id, other-text consistency, and no public read access to raw rows — aggregates must be computed server-side and return counts only. If realtime subscription is not available, poll every 15 seconds. Keep DEMO MODE working when no backend is configured.

Supabase를 그대로 쓸 경우에는 `README.md`의 순서대로 SQL을 실행하고 환경변수 2개만 넣으면 된다.

## 3. 배포 전 점검
> Verify a production build. Confirm the response CSV and `_backup_before_game/` are not part of the deployed files. Run the "Must test before release" list in AGENTS.md and report each item as pass/fail. List the exact environment variables I need to set, but never commit secret values.

## 화면을 더 다듬고 싶을 때
- "타일을 눌렀을 때 손맛을 더 살려줘. 화면 구성은 그대로."
- "문제 전환을 더 빠르게/느리게." (`src/components/Survey.jsx`의 `PICK_MS`, `WIPE_MS`)
- "결과 유형 이름과 문구만 바꿔줘." (`src/lib/result.js`의 `sheepTypes`)
- "질문 문구와 코드는 건드리지 말고 표현만 바꿔줘."
