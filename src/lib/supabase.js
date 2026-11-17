import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
// Supabase 대시보드는 이 키를 "Publishable key"라고 부르기도 해서 두 이름을 모두 받는다.
const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

const missingConfig = !url || !anonKey
// 배포본에서 설정이 빠졌을 때 가짜 데모 숫자를 실제 결과처럼 보여주지 않도록,
// 데모는 개발 서버이거나 VITE_DEMO=1로 명시했을 때만 켠다.
export const isMisconfigured = missingConfig && import.meta.env.PROD && import.meta.env.VITE_DEMO !== '1'
export const isDemoMode = missingConfig && !isMisconfigured
export const supabase = missingConfig ? null : createClient(url, anonKey)

export const demoLiveStats = [
  { campus: 'seoul', n: 18 },
  { campus: 'daejeon', n: 7 },
  { campus: 'gwangju', n: 9 },
  { campus: 'gumi', n: 6 },
  { campus: 'buulgyeong', n: 8 },
]

export const demoSummary = {
  round: 'nationwide_oct',
  n: 48,
  campus: { seoul: 18, daejeon: 7, gwangju: 9, gumi: 6, buulgyeong: 8 },
  dev_experience: { 0: 11, 1: 18, 2: 13, 3: 6 },
  expected_study_time: { 0: 2, 1: 6, 2: 15, 3: 16, 4: 6, 5: 2, 6: 1 },
  actual_study_time: { 0: 5, 1: 13, 2: 16, 3: 9, 4: 4, 5: 1, 6: 0 },
  study_perception_vs_self: { peers_more: 27, same_bin: 13, peers_less: 8 },
  concern_before: { class: 14, skill: 9, project: 4, job: 12, time: 4, stamina: 2, relation: 1, none: 2 },
  burden_now: { class: 5, skill: 6, project: 5, job: 14, time: 8, stamina: 8, relation: 1, none: 1 },
  confidence: { 1: 2, 2: 8, 3: 21, 4: 14, 5: 3 },
  transition: [
    { from: 'class', to: 'job', n: 6 },
    { from: 'class', to: 'stamina', n: 4 },
    { from: 'job', to: 'job', n: 8 },
    { from: 'skill', to: 'time', n: 5 },
    { from: 'time', to: 'stamina', n: 3 },
  ],
}
