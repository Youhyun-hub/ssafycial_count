import surveyData from '../data/questions.json'

export const questions = surveyData.questions
export const optionSets = surveyData.option_sets

export function getOptions(question) {
  const raw = question.options ?? optionSets[question.options_ref] ?? []
  return raw.map((option) => {
    if (option.code === 'none' && question.none_label) {
      return { ...option, label: question.none_label }
    }
    return option
  })
}

export function optionByCode(questionId, code) {
  const question = questions.find((q) => q.id === questionId)
  if (!question) return null
  return getOptions(question).find((option) => option.code === code) ?? null
}

export function shortLabel(code) {
  const set = optionSets.concern_burden
  const item = set.find((option) => option.code === code)
  if (!item) return String(code ?? '')
  if (code === 'none') return '특별한 걱정/부담 없음'
  if (code === 'other') return '기타'
  return item.short ?? item.label
}

export function isQuestionVisible(question, answers) {
  if (question.id === 'pilot_participant') return answers.campus === 'seoul'
  if (question.id === 'Q5_reason') {
    const q4 = answers.Q4
    const q5 = answers.Q5
    if (q4 == null || q5 == null) return false
    return q4 !== q5 || q4 === 'other' || q5 === 'other'
  }
  return true
}

export function visibleQuestions(answers) {
  return questions.filter((question) => isQuestionVisible(question, answers))
}

export function validateQuestion(question, answers, otherValues) {
  const value = answers[question.id]

  if (question.type === 'text') {
    if (!question.required) return true
    return Boolean(String(value ?? '').trim())
  }

  if (question.required && (value === undefined || value === null || value === '')) return false

  if (question.allow_other && value === 'other') {
    const other = String(otherValues[question.id] ?? '').trim()
    return other.length > 0
  }

  return true
}

export function makePayload({ answers, otherValues, sessionId }) {
  return {
    session_id: sessionId,
    campus: answers.campus,
    pilot_participant: answers.campus === 'seoul' ? Boolean(answers.pilot_participant) : false,
    dev_experience: answers.Q1,
    expected_study_time: answers.Q2,
    actual_study_time: answers.Q3,
    concern_before: answers.Q4,
    concern_before_other: answers.Q4 === 'other' ? String(otherValues.Q4 ?? '').trim() : null,
    burden_now: answers.Q5,
    burden_now_other: answers.Q5 === 'other' ? String(otherValues.Q5 ?? '').trim() : null,
    // 이전으로 돌아가 Q4/Q5를 같게 바꾼 경우, 숨겨진 문항의 예전 입력은 보내지 않는다.
    change_reason: isQuestionVisible({ id: 'Q5_reason' }, answers)
      ? String(answers.Q5_reason ?? '').trim() || null
      : null,
    confidence: answers.Q6,
    one_line: String(answers.Q7 ?? '').trim() || null,
  }
}
