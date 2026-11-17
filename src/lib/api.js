import { demoLiveStats, demoSummary, isDemoMode, supabase } from './supabase'
import pilotSummary from '../data/pilot_summary.json'

export async function logEvent(sessionId, eventType, questionId = null) {
  if (isDemoMode) return
  try {
    await supabase.from('events').insert({
      session_id: sessionId,
      event_type: eventType,
      question_id: questionId,
    })
  } catch {
    // 이벤트 로깅 실패가 설문 경험을 막지 않도록 조용히 무시
  }
}

export async function submitResponse(payload) {
  if (isDemoMode) {
    await new Promise((resolve) => setTimeout(resolve, 650))
    return { ok: true, demo: true }
  }

  const { error } = await supabase.from('responses').insert(payload)
  if (error) {
    if (error.code === '23505') {
      return { ok: false, duplicate: true, message: '이미 이 브라우저에서 응답이 제출됐어요.' }
    }
    throw error
  }
  return { ok: true }
}

export async function fetchSummary(round = 'nationwide_oct') {
  // 9월 파일럿은 종료된 조사라 DB 대신 집계 숫자만 담은 정적 파일을 쓴다.
  if (round === 'pilot_sep') return pilotSummary
  if (isDemoMode) return demoSummary
  const { data, error } = await supabase.rpc('get_summary', { p_round: round })
  if (error) throw error
  return data
}

export async function fetchLiveStats() {
  if (isDemoMode) return demoLiveStats
  const { data, error } = await supabase.from('live_stats').select('campus,n').order('campus')
  if (error) throw error
  return data ?? []
}

export function subscribeLiveStats(onChange) {
  if (isDemoMode || !supabase) return () => {}

  const channel = supabase
    .channel('live-stats-public')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'live_stats' }, () => {
      fetchLiveStats().then(onChange).catch(() => {})
    })
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}
