import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { once } from 'node:events'
import { createApp } from '../server.mjs'
async function fixture(t) {
  const dir = mkdtempSync('./.test-')
  let server
  async function open() {
    if (server) {
      server.close()
      await once(server, 'close')
    }
    server = createApp(dir).listen(0, '127.0.0.1')
    await once(server, 'listening')
  }
  await open()
  t.after(async () => {
    server.close()
    await once(server, 'close')
    rmSync(dir, { recursive: true, force: true })
  })
  const api = (suffix = '', method = 'GET', obj, headers = {}) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + suffix, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(obj),
    })
  return { api, open }
}
test('中文标题、父子关系及切线参数在服务重启后保留', async (t) => {
  const { api, open } = await fixture(t)
  const p = await (await api('pages', 'POST', { parent: 'tangent' })).json()
  const data = {
    ...p,
    title: '导数笔记',
    blocks: [{ type: 'tangent', props: { at: -1.25 } }],
  }
  assert.equal((await api('pages/' + p.id, 'PUT', data)).status, 200)
  await open()
  assert.deepEqual(
    await (await api('pages/' + p.id)).json().then(({ updated, ...v }) => v),
    {
      id: p.id,
      title: data.title,
      parent: 'tangent',
      rev: 2,
      blocks: data.blocks,
    },
  )
  assert.equal((await (await api('export')).json()).pages.length, 3)
})
test('旧版本不能静默覆盖新版本', async (t) => {
  const { api } = await fixture(t)
  const path = 'pages/tangent',
    p = await (await api(path)).json()
  assert.equal((await api(path, 'PUT', { ...p, title: '已保存' })).status, 200)
  assert.equal((await api(path, 'PUT', p)).status, 409)
  assert.equal((await (await api(path)).json()).title, '已保存')
})
test('拒绝无效父页面、空正文及跨来源写入', async (t) => {
  const { api } = await fixture(t)
  assert.equal((await api('pages', 'POST', { parent: 'unknown' })).status, 404)
  assert.equal(
    (await api('pages/math', 'PUT', { rev: 1, title: '', blocks: [] })).status,
    400,
  )
  assert.equal(
    (await api('pages', 'POST', {}, { Origin: 'https://example.com' })).status,
    403,
  )
})
