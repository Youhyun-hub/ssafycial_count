import { useEffect, useMemo, useRef, useState } from 'react'
import LiveTicker from './components/LiveTicker'
import Sheep from './components/Sheep'
import Survey from './components/Survey'
import Quiz from './components/Quiz'
import Results from './components/Results'
import { fetchLiveStats, fetchSummary, logEvent, submitResponse, subscribeLiveStats } from './lib/api'
import { isDemoMode, isMisconfigured } from './lib/supabase'
import { getSessionId } from './lib/session'
import { makePayload } from './lib/survey'
import { buildQuiz } from './lib/quiz'

const DONE_KEY = 'ssafycial_16_done'
const MIN_LOADING_MS = 1100

function loadDone() {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY))
  } catch {
    return null
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export default function App() {
  const [screen, setScreen] = useState('landing')
  const [answers, setAnswers] = useState({})
  const [otherValues, setOtherValues] = useState({})
  const [summary, setSummary] = useState(null)
  const [pilotSummary, setPilotSummary] = useState(null)
  const [liveStats, setLiveStats] = useState([])
  const [quizResult, setQuizResult] = useState(null)
  const [notice, setNotice] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [saved, setSaved] = useState(loadDone)
  const sessionIdRef = useRef(null)

  if (!sessionIdRef.current) sessionIdRef.current = getSessionId()
  const sessionId = sessionIdRef.current

  const quiz = useMemo(() => buildQuiz(summary, pilotSummary), [summary, pilotSummary])

  useEffect(() => {
    logEvent(sessionId, 'landing_view')
    fetchLiveStats().then(setLiveStats).catch(() => {})
    const unsub = subscribeLiveStats(setLiveStats)
    return unsub
  }, [sessionId])

  function startSurvey() {
    setSubmitError('')
    setScreen('survey')
    logEvent(sessionId, 'survey_start')
    window.scrollTo(0, 0)
  }

  async function loadSummaries() {
    const [current, pilot] = await Promise.all([
      fetchSummary('nationwide_oct'),
      fetchSummary('pilot_sep').catch(() => null),
    ])
    setSummary(current)
    setPilotSummary(pilot)
    fetchLiveStats().then(setLiveStats).catch(() => {})
    return [current, pilot]
  }

  async function finishSurvey(finalAnswers) {
    setScreen('loading')
    setSubmitError('')
    try {
      const result = await submitResponse(makePayload({ answers: finalAnswers, otherValues, sessionId }))
      if (!result.ok && result.duplicate) {
        setNotice('이 브라우저에서는 이미 응답한 기록이 있어요. 현재 결과만 보여드릴게요.')
      } else {
        logEvent(sessionId, 'survey_complete')
      }
      // 집계를 불러오는 동안 잠깐 기대감을 주는 로딩을 유지한다.
      const [[current, pilot]] = await Promise.all([loadSummaries(), wait(MIN_LOADING_MS)])
      persist(finalAnswers, null)
      const hasQuiz = buildQuiz(current, pilot)?.items.length > 0
      setScreen(hasQuiz ? 'quiz' : 'results')
      if (!hasQuiz) logEvent(sessionId, 'result_view')
      window.scrollTo(0, 0)
    } catch (e) {
      setSubmitError(`제출 중 문제가 생겼어요. 잠시 후 다시 시도해주세요. ${e?.message ?? ''}`)
      setScreen('survey')
    }
  }

  function persist(finalAnswers, quizScore) {
    const record = { answers: finalAnswers, quiz: quizScore }
    setSaved(record)
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(record))
    } catch {
      // 저장이 막힌 브라우저에서는 다시 보기만 포기한다
    }
  }

  function finishQuiz(result) {
    setQuizResult(result)
    persist(answers, result)
    setScreen('results')
    logEvent(sessionId, 'result_view')
    window.scrollTo(0, 0)
  }

  async function reopenResults() {
    setAnswers(saved.answers)
    setQuizResult(saved.quiz)
    setScreen('loading')
    try {
      await Promise.all([loadSummaries(), wait(MIN_LOADING_MS)])
      setScreen('results')
      logEvent(sessionId, 'result_view')
    } catch {
      setScreen('landing')
    }
  }

  if (isMisconfigured) {
    return (
      <main className="stage tone-quiz loading-screen">
        <Sheep variant="sweat" size={150} />
        <h1>잠시 점검 중이에요</h1>
        <p>설문 저장소 연결 설정이 빠져 있어요.<br />잠시 후 다시 들러주세요.</p>
      </main>
    )
  }

  if (screen === 'landing') {
    return <Landing liveStats={liveStats} saved={saved} onStart={startSurvey} onReopen={reopenResults} demo={isDemoMode} />
  }

  if (screen === 'loading') {
    return (
      <main className="stage tone-quiz loading-screen">
        <Sheep variant="think" size={150} motion="jump" />
        <h1>세는 중…</h1>
        <p>당신의 답을<br />16기 데이터에 더하고 있어요.</p>
      </main>
    )
  }

  if (screen === 'quiz' && quiz) {
    return <Quiz quiz={quiz} onDone={finishQuiz} />
  }

  if (screen === 'results') {
    return (
      <Results
        answers={answers}
        summary={summary}
        pilotSummary={pilotSummary}
        liveStats={liveStats}
        quiz={quizResult}
        notice={notice}
        onShared={() => logEvent(sessionId, 'share_click')}
      />
    )
  }

  return (
    <Survey
      answers={answers}
      otherValues={otherValues}
      setAnswers={setAnswers}
      setOtherValues={setOtherValues}
      startAt={submitError ? 'Q7' : undefined}
      initialError={submitError}
      onDone={finishSurvey}
      onExit={() => setScreen('landing')}
      onView={(questionId) => logEvent(sessionId, 'question_view', questionId)}
    />
  )
}

function Landing({ liveStats, saved, onStart, onReopen, demo }) {
  return (
    <main className="landing">
      <div className="landing-grid" aria-hidden="true" />
      <section className="title-card">
        <div className="sticker-tag">SSAFYcial · 16기 편</div>
        {liveStats.length > 0 && <LiveTicker stats={liveStats} compact />}
        <Sheep variant="hello" size={170} className="title-sheep" />
        <h1>그래서 SSAFY를<br /><span>세어봤습니다</span></h1>
        <p className="title-copy"><b>다들 그렇다는데, 실제로는요?</b><br />9월엔 서울 7반을 먼저 세어봤고,<br />이번엔 16기 전 캠퍼스를 세어봅니다.</p>

        <ol className="steps">
          <li><b>1</b><span>톡톡 답하기<small>약 1분 · 익명</small></span></li>
          <li><b>2</b><span>맞혀보기<small>보너스 퀴즈</small></span></li>
          <li><b>3</b><span>내 카드 받기<small>결과 즉시 공개</small></span></li>
        </ol>

        {saved?.answers ? (
          <>
            <button className="btn start-btn" type="button" onClick={onReopen}>내 결과 다시 보기 →</button>
            <p className="privacy-note">이 브라우저에서는 이미 참여했어요.<br />응답은 한 번만 반영돼요.</p>
          </>
        ) : (
          <>
            <button className="btn start-btn" type="button" onClick={onStart}>START ▶</button>
            <p className="privacy-note">이름·계정은 수집하지 않아요.<br />중복 응답 방지를 위해 브라우저에 무작위 ID만 저장합니다.</p>
          </>
        )}
        {demo && (
          <div className="demo-badge">
            DEMO MODE · DB 연결 전 미리보기
            {saved?.answers && <button type="button" onClick={() => { localStorage.removeItem(DONE_KEY); window.location.reload() }}>처음부터 다시</button>}
          </div>
        )}
      </section>
    </main>
  )
}
