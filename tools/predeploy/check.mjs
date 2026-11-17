// 배포 직전 검증: 앱을 실제 SQL이 도는 로컬 DB에 붙여, 화면의 모든 숫자가 DB 집계에서 나오는지 확인한다.
import crypto from 'node:crypto'
import puppeteer from 'puppeteer-core'

const APP = process.argv[2]
const API = process.argv[3]
const OUT = process.argv[4]
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  → ${detail}` : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pct = (a, b) => Math.round((a / b) * 100)

// ---- DB 직접 호출 -------------------------------------------------------
const post = (path, body) => fetch(`${API}/rest/v1/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const summary = async () => (await post('rpc/get_summary', { p_round: 'nationwide_oct' })).json()
const adminRows = async () => (await fetch(`${API}/__admin/rows`)).json()
const row = (over = {}) => ({
  session_id: crypto.randomUUID(), campus: 'seoul', pilot_participant: false, dev_experience: 1,
  expected_study_time: 2, actual_study_time: 2, concern_before: 'class', concern_before_other: null,
  burden_now: 'job', burden_now_other: null, change_reason: null, confidence: 3, one_line: null, ...over,
})
const all = [] // 테스트가 넣은 응답을 따로 기록해 두고, 화면 숫자와 독립적으로 대조한다

async function seed(count) {
  const campuses = ['seoul', 'daejeon', 'gwangju', 'gumi', 'buulgyeong']
  const befores = ['class', 'job', 'skill', 'class', 'none', 'time', 'class']
  const nows = ['job', 'job', 'stamina', 'time', 'job', 'stamina', 'class', 'relation', 'job', 'skill', 'job']
  for (let i = 0; i < count; i++) {
    const k = all.length + i * 3
    const r = row({
      campus: campuses[k % 5], dev_experience: k % 4, expected_study_time: (k * 2) % 7, actual_study_time: (k * 5 + 1) % 7,
      concern_before: befores[k % befores.length], burden_now: nows[k % nows.length], confidence: 1 + (k % 5),
    })
    const res = await post('responses', r)
    if (res.status !== 201) throw new Error(`seed failed ${res.status} ${await res.text()}`)
    all.push(r)
  }
}
const count = (fn) => all.filter(fn).length

// ---- 1. DB 규칙 ---------------------------------------------------------
console.log('\n[1] DB 규칙 (실제 PostgreSQL, anon 권한)')
{
  const read = await fetch(`${API}/rest/v1/responses?select=*`)
  check('원본 응답은 공개 권한으로 읽을 수 없다', read.status === 403, `HTTP ${read.status}`)
  const readEv = await fetch(`${API}/rest/v1/events?select=*`)
  check('이벤트 로그도 읽을 수 없다', readEv.status === 403, `HTTP ${readEv.status}`)
  const sid = crypto.randomUUID()
  const first = await post('responses', row({ session_id: sid }))
  const second = await post('responses', row({ session_id: sid }))
  const dup = await second.json()
  check('같은 세션의 두 번째 제출은 거부된다', first.status === 201 && dup.code === '23505', `code ${dup.code}`)
  all.push(row({ session_id: sid }))
  check("'기타'를 고르고 내용이 없으면 거부된다", (await post('responses', row({ burden_now: 'other' }))).status === 400)
  check("'기타'가 아닌데 기타 내용이 있으면 거부된다", (await post('responses', row({ burden_now_other: '몰래' }))).status === 400)
  check('서울이 아닌데 9월 참여=true면 거부된다', (await post('responses', row({ campus: 'gumi', pilot_participant: true }))).status === 400)
  check('없는 캠퍼스 코드는 거부된다', (await post('responses', row({ campus: 'busan' }))).status === 400)
  check('자신감 6점은 거부된다', (await post('responses', row({ confidence: 6 }))).status === 400)
  check('세션 ID 없는 제출은 거부된다', (await post('responses', row({ session_id: null }))).status === 400)
  const forge = await post('responses', { ...row(), survey_round: 'pilot_sep' })
  check('조사 회차(survey_round)를 조작해 넣을 수 없다', forge.status === 403, `HTTP ${forge.status}`)
  const s = await summary()
  check('집계 결과에 자유 서술·세션 정보가 없다', !JSON.stringify(s).match(/one_line|change_reason|session|other/), Object.keys(s).join(','))
  check('거부된 제출은 집계에 반영되지 않는다', s.n === 1, `n=${s.n}`)
  const live = await (await fetch(`${API}/rest/v1/live_stats?select=campus,n&order=campus.asc`)).json()
  check('캠퍼스 카운터가 저장과 함께 올라간다', live.find((r) => r.campus === 'seoul').n === 1)
}

// ---- 브라우저 도우미 ------------------------------------------------------
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
async function newVisitor() {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(String(e)))
  await page.goto(APP, { waitUntil: 'networkidle2' })
  await sleep(500)
  return page
}
const clickText = async (page, text) => {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(t))
    if (el) el.click()
    return Boolean(el)
  }, text)
  if (!ok) throw new Error(`button not found: ${text}`)
}
const text = (page, sel) => page.$eval(sel, (el) => el.innerText).catch(() => null)
const texts = (page, sel) => page.$$eval(sel, (els) => els.map((el) => el.innerText.replace(/\s+/g, ' ').trim()))

// 대전 · 경험 없음 · 예상 2~3시간 · 나 1~2시간 · 걱정 수업 → 부담 체력 · 자신감 3
const MINE = { campus: 'daejeon', pilot_participant: false, dev_experience: 0, expected_study_time: 2, actual_study_time: 1, concern_before: 'class', burden_now: 'stamina', confidence: 3 }
async function answerSurvey(page) {
  await clickText(page, 'START')
  await sleep(700)
  for (const label of ['대전', '거의 경험이 없었다', '2시간 이상 ~ 3시간 미만', '1시간 이상 ~ 2시간 미만', '수업 내용을 이해하고', '체력적으로 버티는 것']) {
    await clickText(page, label)
    await sleep(1100)
  }
  await page.type('textarea', '체력이 제일 중요했다')
  await clickText(page, '다음')
  await sleep(1100)
  await clickText(page, '3')
  await sleep(1100)
  await page.type('textarea', '버티는 중')
  await clickText(page, '결과 보러가기')
  await sleep(2600)
}

// ---- 2. 첫 응답자 (DB에 1명만 있는 상태) ------------------------------------
console.log('\n[2] 응답이 거의 없을 때')
const p1 = await newVisitor()
check('시작 화면 인원이 DB 값이다 (1명)', (await text(p1, '.live-pill'))?.includes('1명'), await text(p1, '.live-pill'))
await answerSurvey(p1)
all.push(row({ ...MINE }))
{
  const rows = await adminRows()
  const saved = rows[rows.length - 1]
  const same = Object.entries(MINE).every(([k, v]) => saved[k] === v)
  check('고른 답이 그대로 DB에 저장됐다', same && saved.change_reason === '체력이 제일 중요했다' && saved.one_line === '버티는 중' && saved.survey_round === 'nationwide_oct', JSON.stringify({ campus: saved.campus, q4: saved.concern_before, q5: saved.burden_now, q6: saved.confidence }))
  const intro = await text(p1, '.quiz-intro')
  check('응답 30명 미만이면 퀴즈는 9월 7반 기준으로 나온다', intro?.includes('9월 서울 7반') && intro.includes('21명 기준'), intro?.replace(/\s+/g, ' ').slice(0, 60))
  await clickText(p1, '건너뛰고 결과 보기')
  await sleep(1500)
  check('결과 화면 인원이 DB 값이다 (2명)', (await text(p1, '.results-hero p'))?.includes('2명'), await text(p1, '.results-hero p'))
  // 9월 7반 21명 집계(pilot_summary.json): 걱정=수업 7, 부담=체력 5, 남들이 더 6, 자신감 3점 13
  const early = (await texts(p1, '.same-tile strong')).map((t) => parseInt(t, 10))
  check('10명 미만이면 16기 대신 9월 7반 기준으로 비교한다', (await text(p1, '.basis-chip'))?.includes('9월 서울 7반 21명 기준') && JSON.stringify(early) === JSON.stringify([33, 24, 29, 62]), `화면 ${early.join('/')}%`)
  check('그때 TOP 3 제목도 9월 7반으로 표시된다', (await p1.evaluate(() => [...document.querySelectorAll('.panel h2')].some((h) => h.innerText.replace(/\s+/g, ' ').includes('9월 서울 7반이 가장 많이 꼽은 부담')))))
  const campus = await texts(p1, '.campus-row')
  check('캠퍼스 현황이 DB 값이다', campus.includes('서울 1명') && campus.includes('대전 1명') && campus.includes('광주 0명'), campus.join(' | '))
  await p1.screenshot({ path: `${OUT}/db-01-first.png`, fullPage: true })
}

// ---- 3. 같은 브라우저 재참여 ----------------------------------------------
console.log('\n[3] 중복 참여')
{
  await p1.reload({ waitUntil: 'networkidle2' })
  await sleep(500)
  check('새로고침하면 다시 응답하는 대신 결과 다시 보기가 뜬다', Boolean(await p1.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('내 결과 다시 보기')))))
  // 완료 기록만 지우고(세션 ID는 유지) 억지로 다시 제출해 본다
  await p1.evaluate(() => localStorage.removeItem('ssafycial_16_done'))
  await p1.reload({ waitUntil: 'networkidle2' })
  await sleep(500)
  await answerSurvey(p1)
  await clickText(p1, '건너뛰고 결과 보기')
  await sleep(1500)
  check('억지로 다시 제출해도 안내만 뜨고 화면이 깨지지 않는다', (await text(p1, '.notice-box'))?.includes('이미 응답한 기록'))
  check('DB 응답 수는 그대로다 (2명)', (await summary()).n === 2)
}

// ---- 4. 10명 이상: 화면 숫자 = DB 집계 ------------------------------------
console.log('\n[4] 10명 이상 모였을 때')
await seed(11)
{
  await p1.reload({ waitUntil: 'networkidle2' })
  await sleep(500)
  await clickText(p1, '내 결과 다시 보기')
  await sleep(2600)
  const n = all.length
  const s = await summary()
  check(`DB 집계 인원이 넣은 응답 수와 같다 (${n}명)`, s.n === n, `db=${s.n}`)
  check('결과 화면 인원이 DB 값이다', (await text(p1, '.results-hero p'))?.includes(`${n}명`))
  check('10명 이상이면 9월 7반 기준 표시가 사라진다', (await text(p1, '.basis-chip')) === null)
  const expected = [
    pct(count((r) => r.concern_before === 'class'), n),
    pct(count((r) => r.burden_now === 'stamina'), n),
    pct(count((r) => r.expected_study_time > r.actual_study_time), n),
    pct(count((r) => r.confidence === 3), n),
  ]
  const shown = (await texts(p1, '.same-tile strong')).map((t) => parseInt(t, 10))
  check("'나와 같은 답' 4개 비율이 직접 센 값과 같다", JSON.stringify(shown) === JSON.stringify(expected), `화면 ${shown.join('/')}% · 계산 ${expected.join('/')}%`)
  const burden = {}
  all.forEach((r) => { burden[r.burden_now] = (burden[r.burden_now] || 0) + 1 })
  const top = Object.entries(burden).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).slice(0, 3)
  const pods = (await texts(p1, '.pod-pct')).map((t) => parseInt(t, 10)).sort((a, b) => b - a)
  check('부담 TOP 3 비율이 직접 센 값과 같다', JSON.stringify(pods) === JSON.stringify(top.map(([, c]) => pct(c, n))), `화면 ${pods.join('/')}%`)
  const campus = await texts(p1, '.campus-row')
  const campusOk = [['서울', 'seoul'], ['대전', 'daejeon'], ['광주', 'gwangju'], ['구미', 'gumi'], ['부울경', 'buulgyeong']].every(([label, code]) => campus.includes(`${label} ${count((r) => r.campus === code)}명`))
  check('캠퍼스별 인원이 직접 센 값과 같다', campusOk, campus.join(' | '))
  await p1.screenshot({ path: `${OUT}/db-02-twelve.png`, fullPage: true })
}

// ---- 5. 30명 이상: 퀴즈가 실시간 집계로 전환 ---------------------------------
console.log('\n[5] 30명 이상 모였을 때')
await seed(23)
{
  const p2 = await newVisitor()
  check(`시작 화면 인원이 DB 값이다 (${all.length}명)`, (await text(p2, '.live-pill'))?.includes(`${all.length}명`), await text(p2, '.live-pill'))
  await answerSurvey(p2)
  all.push(row({ ...MINE }))
  const n = all.length
  const intro = await text(p2, '.quiz-intro')
  check('퀴즈 기준이 16기 전체 실시간 집계로 바뀐다', intro?.includes('지금 16기 전체') && intro.includes(`${n}명 기준`), intro?.replace(/\s+/g, ' ').slice(0, 70))
  await clickText(p2, '맞혀보기 START')
  await sleep(600)
  await p2.evaluate(() => document.querySelector('.tile').click())
  await sleep(900)
  const shown = (await texts(p2, '.tile-count small')).map((t) => parseInt(t, 10)).sort((a, b) => b - a)
  const burden = {}
  all.forEach((r) => { burden[r.burden_now] = (burden[r.burden_now] || 0) + 1 })
  const top4 = Object.values(burden).sort((a, b) => b - a).slice(0, 4)
  check('퀴즈 1번 정답 공개 인원이 직접 센 값과 같다', JSON.stringify(shown) === JSON.stringify(top4), `화면 ${shown.join('/')}명 · 계산 ${top4.join('/')}명`)
  await p2.screenshot({ path: `${OUT}/db-03-quiz-live.png`, fullPage: true })
  // 남은 문제를 모두 풀고 카드까지
  for (let i = 0; i < 4; i++) {
    if (i > 0) { await p2.evaluate(() => document.querySelector('.tile').click()); await sleep(700) }
    await p2.evaluate(() => document.querySelector('.go-btn').click())
    await sleep(500)
  }
  await sleep(1800)
  const same = pct(count((r) => r.burden_now === 'stamina'), n)
  check('결과 유형의 "같은 양" 비율이 직접 센 값과 같다', (await text(p2, '.type-same'))?.includes(`${same}%`), await text(p2, '.type-same'))
  const events = await (await fetch(`${API}/__admin/events`)).json()
  check('참여 흐름 이벤트 6종이 모두 기록된다(공유 제외 5종 확인)', ['landing_view', 'survey_start', 'question_view', 'survey_complete', 'result_view'].every((e) => events.some((r) => r.event_type === e)), events.map((r) => `${r.event_type}:${r.n}`).join(' '))
  check('브라우저 오류가 없다', p1.errors.length === 0 && p2.errors.length === 0, [...p1.errors, ...p2.errors].join(' | '))
  await p2.screenshot({ path: `${OUT}/db-04-result-live.png`, fullPage: true })
}

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n총 ${results.length}개 중 ${results.length - failed.length}개 통과, ${failed.length}개 실패`)
process.exit(failed.length ? 1 : 0)
