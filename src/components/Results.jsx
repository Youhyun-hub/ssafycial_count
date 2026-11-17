import { useEffect, useRef, useState } from 'react'
import LiveTicker from './LiveTicker'
import { drawShareCard, saveCard, shareCard } from '../lib/shareCard'
import { MIN_PUBLIC_N, campusLabels, concernLabel, nickname, percent, sameAnswerStats, studyLabels, topEntries } from '../lib/result'

const MEDALS = ['1', '2', '3']

export default function Results({ answers, summary, pilotSummary, liveStats, quiz, notice, onShared }) {
  const canvasRef = useRef(null)
  const [pilotOpen, setPilotOpen] = useState(false)
  const [toast, setToast] = useState('')

  const n = Number(summary?.n || 0)
  const hasEnough = n >= MIN_PUBLIC_N
  // 16기 응답이 충분히 모이기 전에는 9월 서울 7반 집계를 비교 기준으로 쓴다.
  // DB에 섞지 않고 화면에서만 바꿔 보여주며, 어느 기준인지 항상 표시한다.
  const usePilot = !hasEnough && Number(pilotSummary?.n) > 0
  const base = usePilot ? pilotSummary : summary
  const baseN = Number(base?.n || 0)
  const baseName = usePilot ? '9월 서울 7반' : '16기'
  const comparable = hasEnough || usePilot
  const nick = nickname(answers, base)
  const before = concernLabel(answers.Q4)
  const now = concernLabel(answers.Q5)
  const stats = sameAnswerStats(answers, base)
  const samePct = comparable ? nick.samePct : null
  const sameLabel = usePilot ? '7반 중 같은 양' : '16기 중 같은 양'
  const podium = topEntries(base?.burden_now, 3)
  const pilotBefore = topEntries(pilotSummary?.concern_before, 3)
  const pilotNow = topEntries(pilotSummary?.burden_now, 3)

  useEffect(() => {
    if (!canvasRef.current) return
    drawShareCard(canvasRef.current, { campus: campusLabels[answers.campus] ?? '', nick, before, now, quiz, n, samePct, sameLabel })
  }, [answers, quiz, n, samePct, sameLabel])

  function flash(message) {
    setToast(message)
    setTimeout(() => setToast(''), 2200)
  }

  async function onSave() {
    const ok = await saveCard(canvasRef.current)
    flash(ok ? '카드 이미지를 저장했어요!' : '저장에 실패했어요. 화면을 캡처해 주세요.')
    if (ok) onShared()
  }

  async function onShare() {
    try {
      const result = await shareCard(canvasRef.current, {
        title: '그래서 SSAFY를 세어봤습니다',
        text: `나는 '${nick.name}'! SSAFY 16기는 지금 어떤 상태일까?`,
        url: window.location.href,
      })
      if (result === 'copied') flash('문구와 링크를 복사했어요!')
      onShared()
    } catch {
      // 사용자가 공유창을 닫은 경우 무시
    }
  }

  return (
    <main className="results">
      <header className="results-hero">
        <div className="sticker-tag">COUNT COMPLETE</div>
        <h1>당신도 세어졌어요!</h1>
        <p>{n > 0 ? <>지금까지 <strong>{n}명</strong>이 함께 세었어요.</> : '집계를 불러오는 중이에요.'}</p>
        {notice && <div className="notice-box">{notice}</div>}
      </header>

      <div className="results-stack">
        <section className="panel card-panel">
          <div className="panel-tag">나는 어떤 양?</div>
          <canvas ref={canvasRef} className="share-canvas" role="img" aria-label={`나의 SSAFY 카드: ${nick.name}. 입과 전 걱정 ${before}, 지금 부담 ${now}.`} />
          <p className="type-line">{nick.route}</p>
          {samePct != null && <p className="type-same">{baseName} 응답자의 <b>{samePct}%</b>가 같은 양이에요</p>}
          <div className="card-actions">
            <button className="btn save-btn" type="button" onClick={onSave}>이미지 저장 ⬇</button>
            <button className="btn share-btn" type="button" onClick={onShare}>친구에게 공유 ↗</button>
          </div>
          <p className="fine">카드에는 걱정·부담 경로와 맞혀보기 점수만 들어가요.<br />공부시간과 자신감은 담지 않아요.</p>
        </section>

        <section className="panel">
          <div className="panel-tag">ME &amp; 16기</div>
          <h2>나와 같은 답을 고른 사람은?</h2>
          {usePilot && (
            <p className="basis-chip"><b>9월 서울 7반 {baseN}명 기준</b><br />16기 응답이 {MIN_PUBLIC_N}명 모이면 16기 기준으로 바뀌어요</p>
          )}
          {comparable ? (
            <div className="same-grid">
              {stats.map((row, i) => (
                <div className={`same-tile c${i}`} key={row.key}>
                  <small>{row.title}</small>
                  <b>{row.mine}</b>
                  <strong>{row.pct}<i>%</i></strong>
                  <span>{baseN}명 중 {row.count}명</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="wait-box">아직 {n}명이라 전체 비율은 {MIN_PUBLIC_N}명이 모이면 공개돼요.<br />나중에 다시 들러보세요!</p>
          )}
          <div className="mine-row">
            <span>우리 반 예상 <b>{studyLabels[String(answers.Q2)]}</b></span>
            <span>나의 최근 일주일 <b>{studyLabels[String(answers.Q3)]}</b></span>
          </div>
          <p className="fine">공부시간은 '우리 반에 대한 예상'과 '내 자기보고'를 비교한 참고 지표예요.<br />실제 시간 차이를 뜻하지 않고, 많고 적음에 정답은 없어요.</p>
        </section>

        {comparable && podium.length === 3 && (
          <section className="panel">
            <div className="panel-tag">TOP 3</div>
            <h2>{usePilot ? '9월 서울 7반이 가장 많이 꼽은 부담' : '지금 16기가 가장 많이 꼽은 부담'}</h2>
            <div className="podium">
              {[1, 0, 2].map((rank) => (
                <div className={`pod rank${rank + 1}`} key={podium[rank].key}>
                  <div className="pod-name">{concernLabel(podium[rank].key)}</div>
                  <div className="pod-pct">{percent(podium[rank].count, baseN)}%</div>
                  <div className="pod-block">{MEDALS[rank]}</div>
                </div>
              ))}
            </div>
            <p className="fine">{usePilot ? `9월 서울 7반 응답 ${baseN}명 기준` : <>16기 응답 {baseN}명 기준<br />응답이 모일수록 순위가 바뀔 수 있어요.</>}</p>
          </section>
        )}

        {pilotSummary?.n > 0 && (
          <section className="panel dark">
            <div className="panel-tag">SECRET FILE</div>
            <h2>9월, 서울 7반을 먼저 세어봤더니</h2>
            {!pilotOpen ? (
              <button className="btn unlock-btn" type="button" onClick={() => setPilotOpen(true)}>▶ 눌러서 열어보기</button>
            ) : (
              <div className="pilot-grid">
                <div>
                  <small>입과 전 걱정 TOP 3</small>
                  {pilotBefore.map((row, i) => <p key={row.key}><i>{i + 1}</i>{concernLabel(row.key)}<b>{row.count}명</b></p>)}
                </div>
                <div>
                  <small>당시 부담 TOP 3</small>
                  {pilotNow.map((row, i) => <p key={row.key}><i>{i + 1}</i>{concernLabel(row.key)}<b>{row.count}명</b></p>)}
                </div>
              </div>
            )}
            <p className="fine">9월 서울 7반 {pilotSummary.n}명 기준.<br />모집 범위와 시점이 달라, 지금 결과와 직접 비교하기보다 참고로 봐주세요.</p>
          </section>
        )}

        <LiveTicker stats={liveStats} />

        <footer className="results-foot">
          <p>더 자세한 결과는 SSAFYcial 기사로 찾아올게요.</p>
          <p>@hellossafycial · @log_me_16</p>
        </footer>
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  )
}
