-- =====================================================================
-- 그래서 SSAFY를 세어봤습니다 — 16기 편 / Supabase 스키마
-- Supabase 대시보드 > SQL Editor에 통째로 붙여넣고 한 번 실행
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. responses : 설문 응답 (익명 사용자는 INSERT만 가능)
-- ---------------------------------------------------------------------
create table public.responses (
  id                   uuid primary key default gen_random_uuid(),
  survey_round         text not null default 'nationwide_oct'
                         check (survey_round in ('pilot_sep', 'nationwide_oct')),
  session_id           uuid,

  campus               text check (campus in ('seoul','daejeon','gwangju','gumi','buulgyeong')),
  pilot_participant    boolean,

  dev_experience       smallint not null check (dev_experience between 0 and 3),          -- Q1
  expected_study_time  smallint not null check (expected_study_time between 0 and 6),     -- Q2
  actual_study_time    smallint not null check (actual_study_time between 0 and 6),       -- Q3

  concern_before       text not null check (concern_before in
                         ('class','skill','project','job','time','stamina','relation','none','other')),  -- Q4
  concern_before_other text check (char_length(concern_before_other) <= 100),

  burden_now           text not null check (burden_now in
                         ('class','skill','project','job','time','stamina','relation','none','other')),  -- Q5
  burden_now_other     text check (char_length(burden_now_other) <= 100),

  change_reason        text check (char_length(change_reason) <= 120),                    -- Q5_reason
  confidence           smallint not null check (confidence between 1 and 5),              -- Q6
  one_line             text check (char_length(one_line) <= 100),                         -- Q7

  created_at           timestamptz not null default now(),

  -- 10월 응답은 캠퍼스·9월 참여 여부 필수 (9월 파일럿 행은 없어도 됨)
  constraint oct_requires_campus check (
    survey_round = 'pilot_sep'
    or (campus is not null and pilot_participant is not null)
  )
);

alter table public.responses enable row level security;

-- 기본 권한을 모두 회수한 뒤, 응답자가 채울 컬럼에만 INSERT 허용
-- (id, survey_round, created_at은 서버 기본값만 사용 → 조작 불가)
revoke all on public.responses from anon, authenticated;
grant insert (
  session_id, campus, pilot_participant,
  dev_experience, expected_study_time, actual_study_time,
  concern_before, concern_before_other, burden_now, burden_now_other,
  change_reason, confidence, one_line
) on public.responses to anon;

create policy "anon can insert oct responses"
  on public.responses for insert to anon
  with check (survey_round = 'nationwide_oct');
-- SELECT 정책은 일부러 만들지 않음 → 원본 응답은 아무도 못 읽음


-- ---------------------------------------------------------------------
-- 2. events : 퍼널 로깅 (INSERT만 가능)
-- ---------------------------------------------------------------------
create table public.events (
  id          bigint generated always as identity primary key,
  session_id  uuid not null,
  event_type  text not null check (event_type in
                ('landing_view','survey_start','question_view','survey_complete','result_view','share_click')),
  question_id text check (char_length(question_id) <= 30),   -- question_view일 때 어느 문항인지 (이탈 지점 분석용)
  created_at  timestamptz not null default now()
);

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant insert (session_id, event_type, question_id) on public.events to anon;

create policy "anon can insert events"
  on public.events for insert to anon
  with check (true);


-- ---------------------------------------------------------------------
-- 3. live_stats : 캠퍼스별 실시간 응답 수 (누구나 읽기 가능, 숫자만 있음)
--    responses는 읽기 금지라 실시간 구독이 안 되므로, 숫자만 따로 둔 테이블
-- ---------------------------------------------------------------------
create table public.live_stats (
  campus text primary key,
  n      integer not null default 0
);

insert into public.live_stats (campus) values
  ('seoul'), ('daejeon'), ('gwangju'), ('gumi'), ('buulgyeong');

alter table public.live_stats enable row level security;
revoke all on public.live_stats from anon, authenticated;
grant select on public.live_stats to anon;

create policy "anyone can read live stats"
  on public.live_stats for select to anon
  using (true);

-- 10월 응답이 들어올 때마다 해당 캠퍼스 카운트 +1
create or replace function public.bump_live_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.survey_round = 'nationwide_oct' then
    update public.live_stats set n = n + 1 where campus = new.campus;
  end if;
  return new;
end;
$$;

create trigger trg_bump_live_stats
  after insert on public.responses
  for each row execute function public.bump_live_stats();

-- 실시간 구독 켜기
alter publication supabase_realtime add table public.live_stats;


-- ---------------------------------------------------------------------
-- 4. get_summary : 결과 페이지용 집계 (원본 행 대신 개수만 반환)
--    호출: supabase.rpc('get_summary', { p_round: 'nationwide_oct' })
--          supabase.rpc('get_summary', { p_round: 'pilot_sep' })
--    Q5_reason, Q7, 기타 텍스트는 반환하지 않음
-- ---------------------------------------------------------------------
create or replace function public.get_summary(p_round text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with r as (
    select * from public.responses where survey_round = p_round
  )
  select jsonb_build_object(
    'round', p_round,
    'n', (select count(*) from r),

    'campus', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
               from (select campus as k, count(*) c from r where campus is not null group by 1) t),

    'dev_experience', (select coalesce(jsonb_object_agg(k::text, c), '{}'::jsonb)
                       from (select dev_experience as k, count(*) c from r group by 1) t),

    'expected_study_time', (select coalesce(jsonb_object_agg(k::text, c), '{}'::jsonb)
                            from (select expected_study_time as k, count(*) c from r group by 1) t),

    'actual_study_time', (select coalesce(jsonb_object_agg(k::text, c), '{}'::jsonb)
                          from (select actual_study_time as k, count(*) c from r group by 1) t),

    'concern_before', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
                       from (select concern_before as k, count(*) c from r group by 1) t),

    'burden_now', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
                   from (select burden_now as k, count(*) c from r group by 1) t),

    'confidence', (select coalesce(jsonb_object_agg(k::text, c), '{}'::jsonb)
                   from (select confidence as k, count(*) c from r group by 1) t),

    -- 입과 전 걱정 → 현재 부담 이동 (흐름도용)
    'transition', (select coalesce(jsonb_agg(jsonb_build_object('from', f, 'to', t2, 'n', c)), '[]'::jsonb)
                   from (select concern_before f, burden_now t2, count(*) c from r group by 1, 2) t)
  );
$$;

revoke all on function public.get_summary(text) from public;
grant execute on function public.get_summary(text) to anon;
