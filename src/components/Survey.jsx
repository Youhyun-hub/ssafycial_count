import { useEffect, useRef, useState } from 'react'
import Sheep from './Sheep'
import { getOptions, questions, shortLabel, validateQuestion, visibleQuestions } from '../lib/survey'

const PICK_MS = 300
const WIPE_MS = 560
// 보기 문장이 이보다 길면 두 칸 대신 한 줄에 하나씩 배치해 어색한 줄바꿈을 막는다.
const LONG_LABEL = 16
// 질문이 길면 글자를 한 단계 줄여 보기가 첫 화면에 들어오게 한다.
const LONG_QUESTION = 34

// 화면 전환 때 크게 뜨는 라운드 이름. 응답을 평가하지 않는 중립 문구만 쓴다.
const KICKER = {
  campus: '어디서 왔나요',
  pilot_participant: '잠깐 확인',
  Q1: '입과 전의 나',
  Q2: '우리 반 예상',
  Q3: '나의 일주일',
  Q4: '입과 전 걱정',
  Q5: '지금의 부담',
  Q5_reason: '보너스 질문',
  Q6: '자신감 체크',
  Q7: '마지막 한 줄',
}

export default function Survey({ answers, otherValues, setAnswers, setOtherValues, startAt, initialError = '', onDone, onExit, onView }) {
  const [qid, setQid] = useState(startAt ?? questions[0].id)
  const [locked, setLocked] = useState(false)
  const [wipe, setWipe] = useState(null)
  const [error, setError] = useState(initialError)
  const timers = useRef([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  const visible = visibleQuestions(answers)
  const index = Math.max(visible.findIndex((q) => q.id === qid), 0)
  const question = visible[index]
  const value = answers[question.id]
  const isChoice = question.type !== 'text'
  const needsOtherText = question.allow_other && value === 'other'
  const answered = validateQuestion(question, answers, otherValues) && value !== undefined && value !== ''

  useEffect(() => {
    onView(question.id)
  }, [question.id])

  function goNext(nextAnswers) {
    const list = visibleQuestions(nextAnswers)
    const at = list.findIndex((q) => q.id === question.id)
    if (at >= list.length - 1) {
      setLocked(true)
      onDone(nextAnswers)
      return
    }
    const target = list[at + 1]
    setLocked(true)
    setWipe({ num: at + 2, total: list.length, label: KICKER[target.id], tone: (at + 1) % 6 })
    later(() => {
      setQid(target.id)
      setError('')
      window.scrollTo(0, 0)
    }, WIPE_MS / 2)
    later(() => {
      setWipe(null)
      setLocked(false)
    }, WIPE_MS)
  }

  function choose(code) {
    if (locked) return
    const next = { ...answers, [question.id]: code }
    if (question.id === 'campus' && code !== 'seoul') next.pilot_participant = false
    setAnswers(next)
    if (question.allow_other && code !== 'other') {
      setOtherValues((old) => ({ ...old, [question.id]: '' }))
    }
    setError('')
    if (code === 'other') return
    setLocked(true)
    later(() => goNext(next), PICK_MS)
  }

  function submitStep() {
    if (locked) return
    if (!validateQuestion(question, answers, otherValues)) {
      setError(needsOtherText ? '기타를 골랐다면 내용을 짧게 적어주세요.' : '답을 고르면 다음으로 넘어가요.')
      return
    }
    goNext(answers)
  }

  function back() {
    if (locked) return
    if (index === 0) return onExit()
    setQid(visible[index - 1].id)
    setError('')
  }

  const isLast = index === visible.length - 1
  const textValue = String(value ?? '')

  return (
    <main className={`stage tone-${index % 6}`}>
      <header className="hud">
        <button className="hud-back" type="button" onClick={back} aria-label="이전 질문으로">← 이전</button>
        <div className="hud-dots" aria-hidden="true">
          {visible.map((q, i) => (
            <span key={q.id} className={i < index ? 'done' : i === index ? 'now' : ''}>{i < index && <Sheep variant="head" size={17} motion="pop" />}</span>
          ))}
        </div>
        <div className="hud-count" aria-label={`${visible.length}문제 중 ${index + 1}번째`}>{index + 1}<small>/{visible.length}</small></div>
      </header>

      <section className={`q-card ${question.text?.length > LONG_QUESTION ? 'long' : ''}`} key={question.id}>
        <div className="q-kicker">Q{index + 1} · {KICKER[question.id]}</div>
        {question.id === 'Q5_reason' ? (
          <>
            <h1>고민의 방향이 달라졌네요</h1>
            <div className="route-chips">
              <span><small>입과 전</small>{shortLabel(answers.Q4)}</span>
              <b>→</b>
              <span><small>지금</small>{shortLabel(answers.Q5)}</span>
            </div>
            <p className="q-help">{question.text_suffix}</p>
          </>
        ) : (
          <>
            <h1>{question.text}</h1>
            {question.help?.map((line) => <p className="q-help" key={line}>· {line}</p>)}
          </>
        )}
      </section>

      <section className="answers" key={`a-${question.id}`}>
        {question.type === 'text' && (
          <div className="text-box">
            <textarea
              value={textValue}
              maxLength={question.max_length}
              placeholder={question.placeholder ?? '짧게 적어주세요.'}
              onChange={(e) => { setAnswers((prev) => ({ ...prev, [question.id]: e.target.value })); setError('') }}
            />
            <div className="text-meta"><span>안 써도 괜찮아요</span><span>{textValue.length} / {question.max_length}</span></div>
          </div>
        )}

        {question.type === 'scale' && (
          <div className="scale">
            <div className="scale-tiles">
              {Array.from({ length: question.max - question.min + 1 }, (_, i) => question.min + i).map((v, i) => (
                <button key={v} type="button" className={`tile scale-tile c${i} ${value === v ? 'picked' : ''} ${locked && value !== v ? 'dim' : ''}`} style={{ '--i': i }} aria-pressed={value === v} onClick={() => choose(v)}>
                  {v}
                </button>
              ))}
            </div>
            <div className="scale-ends"><span>1 = {question.min_label}</span><span>5 = {question.max_label}</span></div>
          </div>
        )}

        {question.type === 'single' && (
          <div className={getOptions(question).some((o) => o.label.length > LONG_LABEL) ? 'tiles one' : 'tiles'}>
            {getOptions(question).map((option, i) => (
              <button
                key={String(option.code)}
                type="button"
                className={`tile c${i % 6} ${value === option.code ? 'picked' : ''} ${locked && value !== option.code ? 'dim' : ''}`}
                style={{ '--i': i }}
                aria-pressed={value === option.code}
                onClick={() => choose(option.code)}
              >
                <span className="tile-shape" aria-hidden="true">{i + 1}</span>
                <span className="tile-label">{option.label}</span>
              </button>
            ))}
          </div>
        )}

        {needsOtherText && (
          <input
            className="other-input"
            autoFocus
            maxLength={question.other_max_length}
            value={otherValues[question.id] ?? ''}
            placeholder={question.other_placeholder ?? '직접 입력해주세요.'}
            onChange={(e) => { setOtherValues((prev) => ({ ...prev, [question.id]: e.target.value })); setError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter') submitStep() }}
          />
        )}

        {error && <div className="error-box" role="alert">{error}</div>}

        {(!isChoice || needsOtherText || (answered && !locked)) && (
          <button className="btn go-btn" type="button" disabled={locked} onClick={submitStep}>
            {isLast ? '결과 보러가기 →' : !isChoice && !textValue.trim() ? '건너뛰기 →' : '다음 →'}
          </button>
        )}
      </section>

      {wipe && (
        <div className={`wipe tone-${wipe.tone}`} aria-hidden="true">
          <Sheep variant="cheer" size={120} motion="none" className="wipe-sheep" />
          <div className="wipe-num">Q{wipe.num}</div>
          <div className="wipe-label">{wipe.label}</div>
        </div>
      )}
    </main>
  )
}
