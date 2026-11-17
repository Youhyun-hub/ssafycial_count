// 공유용 결과 카드를 캔버스에 그린다. 걱정→부담 경로와 퀴즈 점수만 담고,
// 공부시간·자신감 같은 민감한 응답은 넣지 않는다.
import { sheepUrl } from './sheep'

const W = 1080
const H = 1350
const INK = '#1b1530'
const DISPLAY = '"Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// 굵은 테두리 + 딱딱한 그림자의 스티커 박스
function sticker(ctx, x, y, w, h, r, fill, depth = 12) {
  ctx.fillStyle = INK
  rounded(ctx, x, y + depth, w, h, r)
  ctx.fill()
  ctx.fillStyle = fill
  rounded(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.lineWidth = 7
  ctx.strokeStyle = INK
  ctx.stroke()
}

function fitText(ctx, text, maxWidth, size, weight = '') {
  let px = size
  do {
    ctx.font = `${weight} ${px}px ${DISPLAY}`.trim()
    px -= 2
  } while (ctx.measureText(text).width > maxWidth && px > 18)
}

export async function drawShareCard(canvas, { campus, nick, before, now, quiz, n, samePct, sameLabel = '16기 중 같은 양' }) {
  if (document.fonts?.load) {
    await document.fonts.load(`64px "Jua"`).catch(() => {})
  }
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'

  // 배경
  ctx.fillStyle = '#6c3df4'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(255,255,255,.13)'
  ctx.lineWidth = 2
  for (let x = 0; x <= W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
  for (let y = 0; y <= H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
  ctx.fillStyle = '#ffc93c'
  ctx.beginPath(); ctx.arc(70, 90, 170, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#1ec9a0'
  ctx.beginPath(); ctx.arc(W - 40, H - 60, 210, 0, Math.PI * 2); ctx.fill()

  // 본체
  sticker(ctx, 70, 80, W - 140, H - 190, 56, '#ffffff', 18)

  // 상단 태그
  ctx.textAlign = 'center'
  sticker(ctx, 250, 130, 580, 76, 38, INK, 0)
  ctx.fillStyle = '#ffffff'
  fitText(ctx, '그래서 SSAFY를 세어봤습니다', 520, 36)
  ctx.fillText('그래서 SSAFY를 세어봤습니다', W / 2, 170)

  ctx.fillStyle = '#6c3df4'
  ctx.font = `34px ${DISPLAY}`
  ctx.fillText(`${campus} 캠퍼스 · SSAFY 16기`, W / 2, 262)

  // 별명
  const sheep = new Image()
  sheep.src = sheepUrl(nick.art)
  await sheep.decode().catch(() => {})
  if (sheep.naturalWidth > 0) {
    // 포즈마다 가로세로 비율이 달라서 252px 상자 안에 비율을 유지해 넣는다
    const scale = Math.min(270 / sheep.naturalWidth, 252 / sheep.naturalHeight)
    const w = sheep.naturalWidth * scale
    const h = sheep.naturalHeight * scale
    ctx.drawImage(sheep, W / 2 - w / 2, 534 - h, w, h)
  }
  ctx.fillStyle = INK
  fitText(ctx, nick.name, 800, 100)
  ctx.fillText(nick.name, W / 2, 582)
  ctx.fillStyle = '#6f6882'
  fitText(ctx, nick.desc, 800, 38)
  ctx.fillText(nick.desc, W / 2, 656)

  // 걱정 → 부담
  sticker(ctx, 130, 720, 360, 190, 32, '#e7dcff')
  sticker(ctx, 590, 720, 360, 190, 32, '#fff0b3')
  ctx.fillStyle = '#6c3df4'
  ctx.font = `30px ${DISPLAY}`
  ctx.fillText('입과 전 걱정', 310, 772)
  ctx.fillText('지금 부담', 770, 772)
  ctx.fillStyle = INK
  fitText(ctx, before, 310, 50)
  ctx.fillText(before, 310, 846)
  fitText(ctx, now, 310, 50)
  ctx.fillText(now, 770, 846)
  ctx.font = `76px ${DISPLAY}`
  ctx.fillText('→', W / 2, 818)

  // 하단 스탯
  const stats = []
  if (quiz) stats.push({ label: quiz.scope === 'pilot' ? '7반 맞혀보기' : '16기 맞혀보기', value: `${quiz.score} / ${quiz.total}`, fill: '#c9f5e6' })
  if (samePct != null) stats.push({ label: sameLabel, value: `${samePct}%`, fill: '#ffd9e3' })
  else if (n > 0) stats.push({ label: '함께 세어본 사람', value: `${n}명`, fill: '#ffd9e3' })
  const boxW = stats.length === 2 ? 360 : 820
  stats.forEach((stat, i) => {
    const x = stats.length === 2 ? 130 + i * 460 : 130
    sticker(ctx, x, 970, boxW, 150, 32, stat.fill)
    ctx.fillStyle = '#6f6882'
    ctx.font = `28px ${DISPLAY}`
    ctx.fillText(stat.label, x + boxW / 2, 1012)
    ctx.fillStyle = INK
    ctx.font = `62px ${DISPLAY}`
    ctx.fillText(stat.value, x + boxW / 2, 1076)
  })

  ctx.fillStyle = '#6f6882'
  ctx.font = `30px ${DISPLAY}`
  ctx.fillText('@hellossafycial · @log_me_16', W / 2, 1186)

  ctx.fillStyle = '#ffffff'
  ctx.font = `36px ${DISPLAY}`
  ctx.fillText('나도 세어보기 ▶', W / 2, H - 52)
}

function toBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

export async function saveCard(canvas) {
  const blob = await toBlob(canvas)
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'ssafycial-count-card.png'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

// 기기가 이미지 공유를 지원하면 카드 이미지와 링크를 함께 보낸다.
export async function shareCard(canvas, { title, text, url }) {
  const blob = canvas ? await toBlob(canvas) : null
  const file = blob ? new File([blob], 'ssafycial-count-card.png', { type: 'image/png' }) : null
  if (file && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ title, text, url, files: [file] })
    return 'shared'
  }
  if (navigator.share) {
    await navigator.share({ title, text, url })
    return 'shared'
  }
  await navigator.clipboard.writeText(`${text}\n${url}`)
  return 'copied'
}
