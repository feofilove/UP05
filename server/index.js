import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const dataDir = join(root, 'data')
const dataFile = join(dataDir, 'leads.json')
const distDir = join(root, 'dist')
const sessions = new Map()
const port = Number(process.env.PORT || 4173)
const adminPassword = process.env.ADMIN_PASSWORD || 'sever2026'
const maxBody = 12_000
const types = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon' }

async function readLeads() { try { return JSON.parse(await readFile(dataFile, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return []; throw e } }
async function saveLeads(rows) { await mkdir(dataDir, { recursive: true }); await writeFile(dataFile, JSON.stringify(rows, null, 2), { encoding: 'utf8', mode: 0o600 }) }
function send(res, code, body, headers = {}) { res.writeHead(code, { 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'http://localhost:5173', 'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type, Authorization', Vary:'Origin', ...headers }); res.end(body) }
function json(res, code, body) { send(res, code, JSON.stringify(body), { 'Content-Type':'application/json; charset=utf-8' }) }
async function body(req) {
  let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > maxBody) throw Object.assign(Error('Тело запроса слишком большое'), { status:413 }) }
  try { return JSON.parse(raw || '{}') } catch { throw Object.assign(Error('Некорректный JSON'), { status:400 }) }
}
function authorized(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const expires = sessions.get(token)
  if (!expires || expires < Date.now()) { sessions.delete(token); return false }
  sessions.set(token, Date.now() + 8 * 60 * 60 * 1000)
  return true
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a)), bb = Buffer.from(String(b))
  return aa.length === bb.length && timingSafeEqual(aa, bb)
}
function clean(x, limit) { return String(x ?? '').trim().slice(0, limit) }
function csvCell(v) {
  let s = String(v ?? '')
  if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s
  return '"' + s.replaceAll('"', '""') + '"'
}
async function serveStatic(req, res, pathname) {
  const base = await stat(distDir).then(() => distDir, () => root)
  let target = normalize(join(base, decodeURIComponent(pathname === '/' ? 'index.html' : pathname)))
  if (!target.startsWith(base)) return send(res, 403, 'Forbidden')
  try {
    const content = await readFile(target)
    send(res, 200, content, { 'Content-Type':types[extname(target)] || 'application/octet-stream' })
  } catch {
    if (base === distDir) {
      try { return send(res, 200, await readFile(join(distDir, 'index.html')), { 'Content-Type':types['.html'] }) } catch {}
    }
    send(res, 404, 'Not found')
  }
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '')
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/api/health') return json(res, 200, { ok:true })
    if (url.pathname === '/api/admin/login' && req.method === 'POST') {
      const input = await body(req)
      if (!safeEqual(input.password, adminPassword)) return json(res, 401, { error:'Неверный пароль' })
      const token = randomBytes(32).toString('hex')
      sessions.set(token, Date.now() + 8 * 60 * 60 * 1000)
      return json(res, 200, { token, expiresIn:28800 })
    }
    if (url.pathname === '/api/leads' && req.method === 'POST') {
      const input = await body(req)
      const name = clean(input.name, 60), phone = clean(input.phone, 20), occasion = clean(input.occasion, 60), budget = clean(input.budget, 60), note = clean(input.note, 300)
      if (name.length < 2 || !/^[+0-9() -]{10,20}$/.test(phone)) return json(res, 400, { error:'Проверьте имя и номер телефона.' })
      const rows = await readLeads()
      const item = { id:randomBytes(12).toString('hex'), created_at:new Date().toISOString(), name, phone, occasion, budget, note }
      rows.unshift(item); await saveLeads(rows)
      return json(res, 201, { ok:true, id:item.id })
    }
    if (url.pathname.startsWith('/api/leads')) {
      if (!authorized(req)) return json(res, 401, { error:'Требуется вход владельца' })
      let rows = await readLeads()
      if (url.pathname === '/api/leads' && req.method === 'GET') {
        const days = Number(url.searchParams.get('range'))
        if ([7,30].includes(days)) { const cutoff = Date.now() - days * 86400000; rows = rows.filter(x => Date.parse(x.created_at) >= cutoff) }
        return json(res, 200, rows)
      }
      if (url.pathname === '/api/leads/export' && req.method === 'GET') {
        const fields = ['Дата','Имя','Телефон','Повод','Бюджет','Комментарий']
        const lines = [fields, ...rows.map(x => [new Date(x.created_at).toLocaleString('ru-RU'), x.name, x.phone, x.occasion, x.budget, x.note])]
        const csv = '\ufeff' + lines.map(row => row.map(csvCell).join(';')).join('\r\n')
        return send(res, 200, csv, { 'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="sweet-omsk-zayavki.csv"' })
      }
      const match = url.pathname.match(/^\/api\/leads\/([a-f0-9]+)$/)
      if (match && req.method === 'DELETE') { const next = rows.filter(x => x.id !== match[1]); if (next.length === rows.length) return json(res, 404, { error:'Заявка не найдена' }); await saveLeads(next); return json(res, 200, { ok:true }) }
      return json(res, 404, { error:'Не найдено' })
    }
    return serveStatic(req, res, url.pathname)
  } catch (error) { json(res, error.status || 500, { error:error.status ? error.message : 'Внутренняя ошибка сервера' }) }
})
server.listen(port, '0.0.0.0', () => console.log('Сладкий Омск доступен на http://localhost:' + port))


