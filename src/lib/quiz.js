import { optionSets } from './survey'
import { concernLabel } from './result'

// 전국 응답이 이 수를 넘기 전까지는 정답이 고정된 9월 파일럿으로 문제를 낸다.
export const QUIZ_MIN_N = 30

const perceptionOptions = [
  { key: 'peers_more', label: '남들이 나보다 더 할 거라 본 사람' },
  { key: 'same_bin', label: '남들도 나와 비슷할 거라 본 사람' },
  { key: 'peers_less', label: '남들이 나보다 덜 할 거라 본 사람' },
]

function modes(options) {
  const max = Math.max(...options.map((o) => o.count))
  return options.filter((o) => o.count === max).map((o) => o.key)
}

export function pickQuizSource(current, pilot) {
  if (Number(current?.n || 0) >= QUIZ_MIN_N) {
    return { summary: current, scope: 'all', who: '지금 16기 전체', basis: `16기 전체 응답 ${current.n}명 기준` }
  }
  if (Number(pilot?.n || 0) > 0) {
    return { summary: pilot, scope: 'pilot', who: '9월 서울 7반', basis: `9월 서울 7반 응답 ${pilot.n}명 기준` }
  }
  return null
}

export function buildQuiz(current, pilot) {
  const source = pickQuizSource(current, pilot)
  if (!source) return null
  const { summary, who } = source
  const n = Number(summary.n)
  const items = []

  // 1. 현재 부담 1위 — 보기는 상위 4개를 문항 원래 순서로 보여줘 순위가 드러나지 않게 한다.
  const burden = summary.burden_now ?? {}
  const topCodes = Object.entries(burden)
    .filter(([code]) => code !== 'other')
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 4)
    .map(([code]) => code)
  if (topCodes.length >= 3) {
    const options = optionSets.concern_burden
      .filter((o) => topCodes.includes(o.code))
      .map((o) => ({ key: o.code, label: concernLabel(o.code), count: Number(burden[o.code] || 0) }))
    items.push({
      id: 'burden_top',
      text: `${who}에서 '지금 가장 큰 부담'으로 제일 많이 꼽힌 것은?`,
      options,
      correct: modes(options),
      total: n,
    })
  }

  // 2. 자신감 최빈 점수
  const confidence = summary.confidence ?? {}
  const confOptions = [1, 2, 3, 4, 5].map((v) => ({ key: String(v), label: `${v}점`, count: Number(confidence[String(v)] || 0) }))
  items.push({
    id: 'confidence_mode',
    text: `${who}의 자신감 점수(1~5점), 가장 많이 나온 점수는?`,
    hint: '1 = 전혀 자신 없다 · 5 = 매우 자신 있다',
    options: confOptions,
    correct: modes(confOptions),
    total: n,
    compact: true,
  })

  // 3. 예상 vs 자기보고 유형
  const perception = summary.study_perception_vs_self
  if (perception) {
    const options = perceptionOptions.map((o) => ({ ...o, count: Number(perception[o.key] || 0) }))
    items.push({
      id: 'perception',
      text: `'우리 반 예상 공부시간'과 '내 공부시간'을 비교했을 때, ${who}에서 가장 많았던 쪽은?`,
      options,
      correct: modes(options),
      total: n,
    })
  }

  // 4. 입과 전 걱정이 지금도 그대로인 사람 vs 바뀐 사람
  const transition = summary.transition ?? []
  if (transition.length > 0) {
    const same = transition.filter((t) => t.from === t.to).reduce((sum, t) => sum + Number(t.n), 0)
    const options = [
      { key: 'same', label: '둘이 똑같은 사람 (걱정이 그대로)', count: same },
      { key: 'changed', label: '둘이 달라진 사람 (걱정이 바뀜)', count: n - same },
    ]
    items.push({
      id: 'same_or_changed',
      text: `'입과 전 걱정'과 '지금 부담'을 비교하면, ${who}에서 더 많았던 쪽은?`,
      options,
      correct: modes(options),
      total: n,
    })
  }

  return { ...source, items }
}
