# 배포 체크리스트

## 추천 경로: Netlify
이번 MVP에는 Vercel 전용 서버 기능이 없어서, 이미 익숙한 Netlify가 가장 빠릅니다.

### Supabase
- [ ] 새 프로젝트 생성
- [ ] `schema.sql` 실행
- [ ] `migration_01.sql` 실행
- [ ] Project URL 복사
- [ ] anon/public key 복사
- [ ] `service_role` 키는 프론트엔드에 절대 넣지 않기

### 로컬 테스트
- [ ] `.env` 생성
- [ ] `npm install`
- [ ] `npm run dev`
- [ ] 서울 선택 시 9월 참여 여부 질문 표시 확인
- [ ] 서울 외 캠퍼스는 해당 질문 건너뛰는지 확인
- [ ] Q4/Q5가 다르면 이유 질문 표시 확인
- [ ] `기타` 선택 시 직접 입력 없이는 다음으로 못 가는지 확인
- [ ] 한 번 제출 후 같은 브라우저에서 재제출이 막히는지 확인
- [ ] 결과 페이지가 정상 표시되는지 확인
- [ ] 캠퍼스 응답 수가 +1 되는지 확인

### Netlify
- [ ] GitHub 저장소에 push
- [ ] Netlify에서 저장소 Import
- [ ] 환경변수 `VITE_SUPABASE_URL` 등록
- [ ] 환경변수 `VITE_SUPABASE_PUBLISHABLE_KEY` 등록 (예전 이름 `VITE_SUPABASE_ANON_KEY`도 동작)
- [ ] Deploy Preview에서 모바일 확인

### 오픈 직전
- [ ] 테스트 응답 삭제
- [ ] events 삭제
- [ ] live_stats 0으로 초기화
- [ ] 실제 배포 URL에서 1건 최종 테스트
- [ ] 최종 테스트 응답도 삭제 후 live_stats 다시 0 확인
- [ ] MM 홍보 링크 교체

## Vercel을 써도 되는 경우
- 새 플랫폼을 경험해보고 싶을 때
- 나중에 개인화 OG 이미지/서버 함수를 붙일 계획이 있을 때

현재 MVP의 기능 차이는 거의 없습니다.
