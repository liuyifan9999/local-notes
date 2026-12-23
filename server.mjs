import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const publicOrigin = (() => {
  const raw = process.env.PUBLIC_ORIGIN
  if (!raw) return null
  const url = new URL(raw)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw new Error('PUBLIC_ORIGIN 必须是不带路径、参数或账号的 http(s) 源地址')
  return url
})()
const initial = [
  {
    type: 'paragraph',
    content:
      '在抛物线上取一个点 P，沿曲线慢慢移动它。经过最低点时，切线的方向会发生什么变化？',
  },
  { type: 'tangent', props: { at: 1 } },
  { type: 'heading', props: { level: 2 }, content: '从斜率看变化' },
  {
    type: 'paragraph',
    content:
      '对函数 f(x) = x²，在横坐标为 a 的位置，切线斜率等于 2a。当 P 从左向右移动，斜率由负变为零，再变为正。',
  },
  {
    type: 'paragraph',
    content: '把 a 调到 0，切线恰好与 x 轴重合。此时函数取得最小值。',
  },
  { type: 'paragraph' },
]
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status })
}
async function body(req) {
  if (req.headers['content-type'] !== 'application/json')
    fail(415, '请发送 JSON')
  let n = 0
  const chunks = []
  for await (const c of req) {
    if ((n += c.length) > 16 * 1024 * 1024)
      fail(413, '笔记超过 16 MiB，请缩小图片或另建笔记')
    chunks.push(c)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString())
    if (data && typeof data === 'object') return data
  } catch {}
  fail(400, '数据格式错误')
}
export function createApp(dir = join(root, 'data')) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'notes.sqlite'))
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS pages(id TEXT PRIMARY KEY,parent TEXT REFERENCES pages(id),title TEXT NOT NULL,blocks TEXT NOT NULL,rev INTEGER DEFAULT 1,updated INTEGER NOT NULL);`)
  const add = db.prepare(
    'INSERT INTO pages(id,parent,title,blocks,updated) VALUES(?,?,?,?,?)',
  )
  if (!db.prepare('SELECT 1 FROM pages LIMIT 1').get()) {
    add.run(
      'math',
      null,
      '微积分',
      JSON.stringify([
        { type: 'paragraph', content: '从一条曲线出发，观察函数的局部变化。' },
      ]),
      Date.now(),
    )
    add.run(
      'tangent',
      'math',
      '切线与导数',
      JSON.stringify(initial),
      Date.now(),
    )
  }
  const list = () =>
    db
      .prepare('SELECT id,parent,title,rev,updated FROM pages ORDER BY rowid')
      .all()
  const get = (id) => {
    const p = db.prepare('SELECT * FROM pages WHERE id=?').get(id)
    if (!p) fail(404, '页面不存在')
    return { ...p, blocks: JSON.parse(p.blocks) }
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    )
    const json = (value, status = 200) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
      })
      res.end(JSON.stringify(value))
    }
    try {
      const host = '127.0.0.1:' + server.address().port
      const allowedHosts = new Set([host])
      const allowedOrigins = new Set(['http://' + host])
      if (publicOrigin) {
        allowedHosts.add(publicOrigin.host)
        allowedHosts.add(publicOrigin.hostname)
        allowedHosts.add(
          publicOrigin.hostname + ':' + (publicOrigin.port || '443'),
        )
        allowedOrigins.add(publicOrigin.origin)
      }
      const origin = req.headers.origin
      if (
        !allowedHosts.has(req.headers.host) ||
        (origin && !allowedOrigins.has(origin))
      )
        fail(403, '仅允许本机同源访问')
      const path = req.url.split('?')[0],
        method = req.method
      if (path === '/api/pages') {
        if (method === 'GET') return json(list())
        if (method === 'POST') {
          const { parent = null } = await body(req)
          if (parent !== null) {
            if (typeof parent !== 'string') fail(400, '无效父页面')
            get(parent)
          }
          const id = randomUUID()
          add.run(id, parent, '', '[{"type":"paragraph"}]', Date.now())
          return json(get(id), 201)
        }
      }
      if (path === '/api/export' && method === 'GET') {
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="notes.json"',
        )
        return json({ format: 1, pages: list().map((p) => get(p.id)) })
      }
      const match = path.match(/^\/api\/pages\/([a-z0-9-]+)$/)
      if (match) {
        const id = match[1]
        if (method === 'GET') return json(get(id))
        if (method === 'PUT') {
          const { rev, title, blocks } = await body(req)
          if (
            !Number.isSafeInteger(rev) ||
            typeof title !== 'string' ||
            !Array.isArray(blocks) ||
            !blocks.length ||
            blocks.some((b) => !b || typeof b.type !== 'string')
          )
            fail(400, '笔记格式不完整')
          const result = db
            .prepare(
              'UPDATE pages SET title=?,blocks=?,updated=?,rev=rev+1 WHERE id=? AND rev=?',
            )
            .run(title, JSON.stringify(blocks), Date.now(), id, rev)
          if (!result.changes) {
            get(id)
            fail(409, '其他窗口已修改这页，请先下载草稿再刷新')
          }
          return json({ rev: rev + 1 })
        }
      }
      if (
        method === 'GET' &&
        (path === '/' || /^\/assets\/[\w.-]+$/.test(path))
      ) {
        const asset = path === '/' ? 'index.html' : path.slice(1)
        const mime = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.woff2': 'font/woff2',
          '.svg': 'image/svg+xml',
          '.ttf': 'font/ttf',
        }[extname(asset)]
        if (mime) {
          const content = readFileSync(join(root, 'dist', asset))
          res.writeHead(200, { 'Content-Type': mime })
          res.end(content)
          return
        }
      }
      fail(404, '未找到')
    } catch (err) {
      json(
        {
          error: err.status
            ? err.message
            : '本地读写失败，请检查构建文件及磁盘权限',
        },
        err.status ?? 500,
      )
    }
  })
  server.on('close', () => db.close())
  return server
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = createApp(process.env.NOTES_DIR)
  server.listen(Number(process.env.PORT || 3210), '127.0.0.1', () =>
    console.log('打开 http://127.0.0.1:' + server.address().port),
  )
}
