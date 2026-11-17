import { useState } from 'react'
import Sheep from './Sheep'
import { percent } from '../lib/result'

export default function Quiz({ quiz, onDone }) {
  const [started, setStarted] = useState(false)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)

  const total = quiz.items.length
  const finish = (finalScore) => onDone({ score: finalScore, total, scope: quiz.scope })

  if (!started) {
    return (
      <main className="stage tone-quiz quiz-intro">
        <Sheep variant="search" size={150} />
        <div className="sticker-tag">BONUS ROUND</div>
        <h1>이번엔 맞혀볼 차례!</h1>
        <p>내 답은 잘 저장됐어요.<br />이제 <strong>{quiz.who}</strong>의 결과를 예상해보세요.</p>
        <div className="intro-facts">
          <span>{total}문제</span><span>시간제한 없음</span><span>{quiz.basis}</span>
        </div>
        <button className="btn start-btn" type="button" onClick={() => setStarted(true)}>맞혀보기 START ▶</button>
        <button className="link-btn" type="button" onClick={() => onDone(null)}>건너뛰고 결과 보기</button>
      </main>
    )
  }

  const item = quiz.items[index]
  const revealed = picked !== null
  const isCorrect = revealed && item.correct.includes(picked)
  const max = Math.max(...item.options.map((o) => o.count ?? 0), 1)

  function pick(key) {
    if (revealed) return
    setPicked(key)
    if (item.correct.includes(key)) setScore((s) => s + 1)
  }

  function next() {
    if (index >= total - 1) return finish(score)
    setIndex(index + 1)
    setPicked(null)
    window.scrollTo(0, 0)
  }

  return (
    <main className="stage tone-quiz">
      <header className="hud">
        <div className="hud-score"><i>★</i> {score}</div>
        <div className="hud-dots" aria-hidden="true">
          {quiz.items.map((q, i) => <span key={q.id} className={i < index ? 'done' : i === index ? 'now' : ''} />)}
        </div>
        <div className="hud-count">{index + 1}<small>/{total}</small></div>
      </header>

      <section className="q-card" key={item.id}>
        <div className="q-kicker">맞혀보기 {index + 1}</div>
        <h1>{item.text}</h1>
        {item.hint && <p className="q-help">{item.hint}</p>}
      </section>

      <section className="answers" key={`a-${item.id}`}>
        <div className={item.compact ? 'scale-tiles' : 'tiles one'}>
          {item.options.map((option, i) => {
            const right = revealed && item.correct.includes(option.key)
            const mine = picked === option.key
            const state = !revealed ? '' : right ? 'right' : mine ? 'wrong' : 'dim'
            return (
              <button
                key={option.key}
                type="button"
                className={`tile c${i % 6} ${item.compact ? 'scale-tile' : ''} ${state} ${mine ? 'picked' : ''}`}
                style={{ '--i': i, '--fill': revealed && option.count != null ? `${(option.count / max) * 100}%` : '0%' }}
                disabled={revealed}
                onClick={() => pick(option.key)}
              >
                {!item.compact && <span className="tile-shape" aria-hidden="true">{right ? '✓' : i + 1}</span>}
                <span className="tile-label">{option.label}</span>
                {revealed && option.count != null && (
                  <span className="tile-count">{percent(option.count, item.total)}%<small>{option.count}명</small></span>
                )}
                {revealed && option.count != null && <span className="tile-bar" aria-hidden="true" />}
              </button>
            )
          })}
        </div>

        {revealed && (
          <div className={`verdict ${isCorrect ? 'ok' : 'no'}`} role="status">
            <Sheep variant={isCorrect ? 'star' : 'sweat'} size={72} motion={isCorrect ? 'jump' : 'wobble'} />
            <div>
              <strong>{isCorrect ? '정답!' : '아깝다!'}</strong>
              <span>{item.reveal ?? quiz.basis}</span>
            </div>
          </div>
        )}

        {revealed && (
          <button className="btn go-btn" type="button" onClick={next}>
            {index >= total - 1 ? '내 결과 카드 받기 →' : '다음 문제 →'}
          </button>
        )}
      </section>
    </main>
  )
}
