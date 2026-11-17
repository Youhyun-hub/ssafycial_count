import { campusLabels } from '../lib/result'

export function totalLive(stats) {
  return stats.reduce((sum, row) => sum + Number(row.n || 0), 0)
}

export default function LiveTicker({ stats, compact = false }) {
  const total = totalLive(stats)
  if (compact) {
    return <div className="live-pill"><span className="pulse-dot" /> 지금까지 {total}명이 세어봤어요</div>
  }
  if (stats.length === 0) return null

  // DB는 코드 알파벳순으로 내려주므로, 설문 보기와 같은 순서로 다시 정렬한다
  const order = Object.keys(campusLabels)
  const rows = [...stats].sort((a, b) => order.indexOf(a.campus) - order.indexOf(b.campus))
  const max = Math.max(...stats.map((row) => Number(row.n || 0)), 1)
  return (
    <section className="panel">
      <div className="panel-tag">LIVE</div>
      <h2>캠퍼스별로 이만큼 모였어요</h2>
      <div className="campus-grid">
        {rows.map((row) => (
          <div className="campus-row" key={row.campus}>
            <span>{campusLabels[row.campus] ?? row.campus}</span>
            <div className="campus-track"><div className="campus-fill" style={{ width: `${(Number(row.n || 0) / max) * 100}%` }} /></div>
            <strong>{row.n}명</strong>
          </div>
        ))}
      </div>
      <p className="fine">순위가 아니라 응답이 어디까지 모였는지 보여주는 현황이에요.</p>
    </section>
  )
}
