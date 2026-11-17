-- =====================================================================
-- migration_01 : schema.sql 실행 후 이어서 실행
--   1) 중복 제출 방지  2) 기타 입력 무결성  3) 9월 참여 여부 보호
--   4) live_stats 삭제 반영 + search_path 보안  5) 인식 격차 지표 추가
-- =====================================================================


-- 1. 10월 응답은 session_id 필수 + 세션당 1회만 제출 -------------------
alter table public.responses
  add constraint oct_requires_session check (
    survey_round = 'pilot_sep' or session_id is not null
  );

create unique index responses_one_per_session
  on public.responses (session_id)
  where survey_round = 'nationwide_oct';


-- 2. 기타를 골랐으면 텍스트 필수, 안 골랐으면 텍스트 없어야 함 ---------
alter table public.responses
  add constraint concern_other_consistent check (
    (concern_before = 'other' and nullif(btrim(concern_before_other), '') is not null)
    or (concern_before <> 'other' and concern_before_other is null)
  ),
  add constraint burden_other_consistent check (
    (burden_now = 'other' and nullif(btrim(burden_now_other), '') is not null)
    or (burden_now <> 'other' and burden_now_other is null)
  );


-- 3. 9월 참여 = true는 서울만 가능 ------------------------------------
alter table public.responses
  add constraint valid_pilot_participant check (
    survey_round = 'pilot_sep' or campus = 'seoul' or pilot_participant = false
  );


-- 4. live_stats: INSERT +1 / DELETE -1, search_path 비우기 ------------
create or replace function public.bump_live_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.survey_round = 'nationwide_oct' then
      update public.live_stats set n = n + 1 where campus = new.campus;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.survey_round = 'nationwide_oct' then
      update public.live_stats set n = greatest(n - 1, 0) where campus = old.campus;
    end if;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_bump_live_stats on public.responses;
create trigger trg_bump_live_stats
  after insert or delete on public.responses
  for each row execute function public.bump_live_stats();

revoke execute on function public.bump_live_stats() from public, anon, authenticated;


-- 5. get_summary: search_path 비우기 + 인식 격차 지표 추가 ------------
create or replace function public.get_summary(p_round text)
returns jsonb
language sql
stable
security definer
set search_path = ''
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

    -- 같은 사람 안에서 Q2(남들 예상) vs Q3(내 공부) 비교
    'study_perception_vs_self', (select jsonb_build_object(
        'peers_more', count(*) filter (where expected_study_time > actual_study_time),
        'same_bin',   count(*) filter (where expected_study_time = actual_study_time),
        'peers_less', count(*) filter (where expected_study_time < actual_study_time)
      ) from r),

    'concern_before', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
                       from (select concern_before as k, count(*) c from r group by 1) t),

    'burden_now', (select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
                   from (select burden_now as k, count(*) c from r group by 1) t),

    'confidence', (select coalesce(jsonb_object_agg(k::text, c), '{}'::jsonb)
                   from (select confidence as k, count(*) c from r group by 1) t),

    'transition', (select coalesce(jsonb_agg(jsonb_build_object('from', f, 'to', t2, 'n', c)), '[]'::jsonb)
                   from (select concern_before f, burden_now t2, count(*) c from r group by 1, 2) t)
  );
$$;

revoke all on function public.get_summary(text) from public;
grant execute on function public.get_summary(text) to anon;


-- ---------------------------------------------------------------------
-- [오픈 직전에만 따로 실행] 테스트 데이터 초기화
--   truncate는 삭제 트리거가 안 돌기 때문에 delete + 0 리셋을 같이 사용
-- ---------------------------------------------------------------------
-- delete from public.responses where survey_round = 'nationwide_oct';
-- delete from public.events;
-- update public.live_stats set n = 0;
