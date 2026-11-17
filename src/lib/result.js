import { optionSets, shortLabel } from './survey'

// 전체 비율을 공개하기 위한 최소 응답 수
export const MIN_PUBLIC_N = 10

export const campusLabels = { seoul: '서울', daejeon: '대전', gwangju: '광주', gumi: '구미', buulgyeong: '부울경' }
export const studyLabels = Object.fromEntries(optionSets.study_time_bins.map((o) => [String(o.code), o.label]))

export const perceptionLabels = {
  peers_more: '남들이 나보다 더 할 거라 봤다',
  same_bin: '남들도 나와 비슷할 거라 봤다',
  peers_less: '남들이 나보다 덜 할 거라 봤다',
}

export function percent(part, whole) {
  if (!whole) return 0
  return Math.round((Number(part || 0) / Number(whole)) * 100)
}

// Q2(우리 반 예상)와 Q3(나의 자기보고)는 같은 구간을 쓰므로 순서 비교만 한다.
// 구간 차이를 시간 차이로 환산하지 않는다.
export function perceptionType(answers) {
  if (answers.Q2 > answers.Q3) return 'peers_more'
  if (answers.Q2 === answers.Q3) return 'same_bin'
  return 'peers_less'
}

export function concernLabel(code) {
  if (code === 'none') return '딱히 없음'
  return shortLabel(code)
}

// 결과 유형 "나는 어떤 양?". 지금의 부담(Q5) 하나로만 정하고, 공부시간·자신감은 쓰지 않는다.
// 잘하고 못함을 평가하지 않는, 지금 상태를 귀엽게 부르는 이름만 쓴다.
const sheepTypes = [
  { codes: ['class', 'skill'], art: 'book', name: '진도 쫓는 양', line: '수업과 실력, 오늘도 부지런히 따라가는 중' },
  { codes: ['project', 'time'], art: 'todo', name: '시간 쪼개는 양', line: '할 일 목록과 눈싸움하는 중' },
  { codes: ['job'], art: 'search', name: '두 탕 뛰는 양', line: '교육 받으랴 취업 길 찾으랴, 눈이 바쁜 중' },
  { codes: ['stamina'], art: 'sleepy', name: '꾸벅꾸벅 양', line: '마음은 달리는데 눈꺼풀이 무거운 중' },
  { codes: ['none'], art: 'relax', name: '뒹굴뒹굴 양', line: '큰 부담 없이 제 속도로 가는 중' },
  { codes: ['relation'], art: 'heart', name: '함께 가는 양', line: '같이 걷는 법을 고민하는 중' },
  { codes: ['other'], art: 'back', name: '나만의 길 가는 양', line: '남들과는 조금 다른 고민과 콧노래 부르며 가는 중' },
]

function routeLine(before, now) {
  if (before === 'none' && now === 'none') return '입과 전에도 지금도 큰 걱정 없이'
  if (before === 'none') return '걱정 없이 왔는데 고민이 하나 생겼어요'
  if (now === 'none') return '입과 전 걱정은 이제 지나간 일'
  if (before === now && before !== 'other') return '입과 전 걱정이 지금도 그대로'
  return '입과 전 걱정과 지금 부담이 달라졌어요'
}

export function nickname(answers, summary) {
  const type = sheepTypes.find((t) => t.codes.includes(answers.Q5)) ?? sheepTypes[sheepTypes.length - 1]
  const sameCount = type.codes.reduce((sum, code) => sum + Number(summary?.burden_now?.[code] || 0), 0)
  return { ...type, desc: type.line, route: routeLine(answers.Q4, answers.Q5), samePct: percent(sameCount, summary?.n) }
}

// "나와 같은 답을 고른 사람" 카드 목록. 위/아래 비교 없이 같은 답의 비율만 보여준다.
export function sameAnswerStats(answers, summary) {
  const n = Number(summary?.n || 0)
  const type = perceptionType(answers)
  const rows = [
    { key: 'before', title: '입과 전 걱정', mine: concernLabel(answers.Q4), count: summary?.concern_before?.[answers.Q4] },
    { key: 'now', title: '지금 가장 큰 부담', mine: concernLabel(answers.Q5), count: summary?.burden_now?.[answers.Q5] },
    { key: 'perception', title: '공부시간 예상', mine: perceptionLabels[type], count: summary?.study_perception_vs_self?.[type] },
    { key: 'confidence', title: '지금 자신감', mine: `${answers.Q6}점`, count: summary?.confidence?.[String(answers.Q6)] },
  ]
  return rows.map((row) => ({ ...row, count: Number(row.count || 0), pct: percent(row.count, n) }))
}

export function topEntries(dist = {}, limit = 3) {
  return Object.entries(dist)
    .filter(([key]) => key !== 'other')
    .map(([key, count]) => ({ key, count: Number(count) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}
