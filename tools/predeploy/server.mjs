// 로컬 검증용 Supabase 대역.
// 실제 PostgreSQL 엔진(PGlite)에 프로젝트의 schema.sql, migration_01.sql을 그대로 실행하고,
// supabase-js가 호출하는 REST 경로를 anon 역할로 실행해 권한·제약·집계를 실제 SQL로 검증한다.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const project = process.argv[2]
const port = Number(process.argv[3] || 54321)
const db = new PGlite()

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create publication supabase_realtime;
  grant usage on schema public to anon, authenticated;
`)
for (const file of ['schema.sql', 'migration_01.sql']) {
  await db.exec(fs.readFileSync(path.join(project, file), 'utf8'))
  console.log('applied', file)
}

const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw Object.assign(new Error(`bad identifier ${name}`), { code: '42601' })
  return `"${name}"`
}

// 모든 요청을 anon 역할로 실행한다 (Supabase의 anon key와 같은 권한)
async function asAnon(sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon')
    return tx.query(sql, params)
  })
}

const statusOf = (code) => ({ 23505: 409, 42501: 403 })[code] ?? 400

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`)
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  if (req.method === 'OPTIONS') return res.writeHead(204).end()

  let raw = ''
  for await (const chunk of req) raw += chunk
  const body = raw ? JSON.parse(raw) : null
  const send = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(data === undefined ? '' : JSON.stringify(data))
  }

  try {
    const route = url.pathname.replace(/^\/rest\/v1\//, '')
    // 검증 스크립트 전용: 관리자 권한으로 저장된 원본을 확인한다 (실서비스에는 없는 경로)
    if (url.pathname === '/__admin/rows') {
      const rows = await db.query('select * from public.responses order by created_at')
      return send(200, rows.rows)
    }
    if (url.pathname === '/__admin/events') {
      const rows = await db.query('select event_type, count(*)::int as n from public.events group by 1 order by 1')
      return send(200, rows.rows)
    }
    if (route.startsWith('rpc/') && req.method === 'POST') {
      const fn = ident(route.slice(4))
      const keys = Object.keys(body ?? {})
      const args = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')
      const result = await asAnon(`select public.${fn}(${args}) as r`, keys.map((k) => body[k]))
      return send(200, result.rows[0].r)
    }
    if (req.method === 'POST') {
      const keys = Object.keys(body)
      const sql = `insert into public.${ident(route)} (${keys.map(ident).join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')})`
      await asAnon(sql, keys.map((k) => body[k]))
      return send(201)
    }
    if (req.method === 'GET') {
      const select = (url.searchParams.get('select') || '*').split(',').map((c) => (c === '*' ? '*' : ident(c))).join(', ')
      const order = url.searchParams.get('order')
      const orderSql = order ? ` order by ${ident(order.split('.')[0])}` : ''
      const result = await asAnon(`select ${select} from public.${ident(route)}${orderSql}`)
      return send(200, result.rows)
    }
    send(404, { message: 'not found' })
  } catch (e) {
    send(statusOf(e.code), { code: e.code ?? 'XX000', message: e.message })
  }
})

server.listen(port, () => console.log(`fake supabase on ${port}`))
