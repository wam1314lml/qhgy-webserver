import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({ entryPoints: [root + 'src/features/config-share/accountImport.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { importShareToAccounts, collectReplacePaths, runBatchImportJob } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const clone = value => JSON.parse(JSON.stringify(value))
const accounts = [1, 2, 3].map(value => ({ value, label: `测试角色${value}` }))
const share = { config: { enabled: false, list: [] }, expiresAt: Date.now() + 60000 }
const adapter = { preview(raw, payload) { return { config: { ...raw, ...payload.config } } } }
let writes = [], reads = [], valid = true, failureId = 0
const api = {
  async read(id) { reads.push(id); return { id, enabled: true, list: [id], ownSetting: id * 10, password: `synthetic-${id}` } },
  async save(id, config) { writes.push([id, clone(config)]); if (id === failureId) throw new Error('合成保存失败') },
}
const run = overrides => importShareToAccounts({ ids: [1, 2, 3], accounts, adapter, share, api, isCurrent: () => valid, onProgress() {}, ...overrides })
let result = await run({ ids: [1, 1, 2, 3] })
assert.equal(result.filter(row => row.success).length, 3)
assert.deepEqual(reads, [1, 2, 3])
for (const [id, value] of writes) { assert.equal(value.enabled, false); assert.deepEqual(value.list, []); assert.equal(value.ownSetting, id * 10); assert.equal(value.password, `synthetic-${id}`) }
writes = []; reads = []; failureId = 2
result = await run()
assert.deepEqual(result.filter(row => !row.success).map(row => row.id), [2]); assert.equal(writes.length, 3)
failureId = 0; writes = []; reads = []
await assert.rejects(run({ ids: [1, 99] }), /当前网页账号/)
assert.equal(reads.length, 0)
result = await run({ share: { ...share, expiresAt: Date.now() - 1 } })
assert.equal(writes.length, 0); assert.equal(result.filter(row => !row.success).length, 3)
valid = false; assert.deepEqual(await run(), []); assert.equal(reads.length, 0)
valid = true
await run({ api: { ...api, async read(id) { valid = false; return api.read(id) } } })
assert.equal(writes.length, 0, '切号/关闭后迟到读取不能保存')
valid = true
for (const stage of ['read', 'save']) {
  reads = []; writes = []
  const attempts = []
  const denied = { response: { status: 403, data: { message: '该账号请求被拒绝' } } }
  const rejectingApi = {
    async read(id) {
      attempts.push(['read', id])
      if (stage === 'read' && id === 1) throw denied
      return api.read(id)
    },
    async save(id, config) {
      attempts.push(['save', id])
      if (stage === 'save' && id === 1) throw denied
      return api.save(id, config)
    },
  }
  result = await run({ api: rejectingApi })
  assert.deepEqual(result.map(row => row.success), [false, true, true], stage + '返回403后仍须逐号尝试')
  assert.equal(result[0].message, '该账号请求被拒绝')
  assert.deepEqual(attempts.filter(([method]) => method === 'read').map(([, id]) => id), [1, 2, 3])
  assert.deepEqual(attempts.filter(([method]) => method === 'save').map(([, id]) => id), stage === 'read' ? [2, 3] : [1, 2, 3])
  const failedIds = result.filter(row => !row.success).map(row => row.id)
  reads = []; writes = []
  const retried = await run({ ids: failedIds })
  assert.deepEqual(reads, [1]); assert.deepEqual(writes.map(([id]) => id), [1])
  assert.equal(retried[0].success, true, '只重试失败项，不重写已成功账号')
}
const eleven = Array.from({ length: 11 }, (_, index) => ({ value: index + 1, label: '合成角色' }))
const rejectedIds = []
result = await run({
  ids: eleven.map(row => row.value), accounts: eleven,
  api: { ...api, async save(id) { rejectedIds.push(id); throw { response: { status: 403, data: '<html>Forbidden</html>' }, message: 'Request failed with status code 403' } } },
})
assert.deepEqual(rejectedIds, eleven.map(row => row.value), '连续403也必须实际尝试全部11个账号，不得将未执行项直接标失败')
assert.equal(result.length, 11)
assert.ok(result.every(row => !row.success && row.message === 'Request failed with status code 403'))
for (const stage of ['read', 'save']) {
  const attempts = []
  result = await run({ api: {
    async read(id) {
      attempts.push(['read', id])
      if (stage === 'read' && id === 2) throw { response: { status: 401 } }
      return api.read(id)
    },
    async save(id) {
      attempts.push(['save', id])
      if (id === 1) throw { response: { status: 403 } }
      if (stage === 'save' && id === 2) throw { response: { status: 401 } }
    },
  } })
  assert.deepEqual(attempts.filter(([method]) => method === 'read').map(([, id]) => id), [1, 2], '403后继续、401后停止后续请求')
  assert.ok(attempts.every(([, id]) => id !== 3))
  assert.equal(result[2].message, '登录已失效，剩余账号未导入')
}
reads = []
await run({ api: { ...api, async save() { valid = false; throw { response: { status: 403 } } } } })
assert.deepEqual(reads, [1], '403后仍尊重切号或关闭取消')
valid = true
writes = []; reads = []
await run({ ids: [1], adapter: { mergeStored(raw) { return { ...raw, converted: true } } } })
assert.equal(writes[0][1].converted, true)

// 批量模式：单请求秒回、异步轮询、replacePaths/deletePaths、部分失败、401 中止、切号取消
const schema = {
  type: 'object',
  properties: {
    basic: { type: 'object', properties: { mail: { type: 'boolean' } } },
    shop: { type: 'object', properties: { buyMap: { type: 'record', value: { type: 'number' }, keyPattern: '^\\d+$' } } },
  },
}
assert.deepEqual(collectReplacePaths({ basic: { mail: false }, shop: { buyMap: { '1': 2 } } }, schema), ['shop.buyMap'])

let batchSubmits = [], pollCalls = 0
const batchApi = {
  async list() { return accounts },
  async read() { throw new Error('批量模式不应逐号读取') },
  async save() { throw new Error('批量模式不应逐号保存') },
  async importBatch(req) {
    batchSubmits.push(req)
    return { jobId: 'job-sync', status: 'completed', total: req.accountIds.length, completed: req.accountIds.length, succeeded: req.accountIds.length, failed: 0, results: req.accountIds.map(id => ({ id, success: true, message: '已导入并保存' })) }
  },
  async pollImportBatch() { pollCalls++; throw new Error('已完成任务不应轮询') },
}
const batchAdapter = {
  project: { id: 'test', name: 'test', schemaVersion: 1, schema },
  preview(cur, payload) {
    return {
      config: { ...cur, ...payload.config },
      groups: [], count: 1, ignored: 0,
      batchPatch: { patch: { basic: { mail: false }, shop: { buyMap: { '1': 2 } } }, deletePaths: ['sw.oldKey'] },
    }
  },
}
const batchRes = await importShareToAccounts({
  ids: [1, 1, 2, 3], accounts, adapter: batchAdapter, share, api: batchApi, current: { basic: { mail: true } },
  isCurrent: () => true, onProgress() {},
})
assert.equal(batchSubmits.length, 1, '多账号导入应只发 1 次提交请求')
assert.equal(pollCalls, 0)
assert.deepEqual(batchSubmits[0].accountIds, [1, 2, 3])
assert.deepEqual(batchSubmits[0].replacePaths, ['shop.buyMap'])
assert.deepEqual(batchSubmits[0].deletePaths, ['sw.oldKey'])
assert.equal(batchRes.filter(r => r.success).length, 3)

// 异步轮询与部分失败
let pollStep = 0
const progressLog = []
const asyncRes = await importShareToAccounts({
  ids: [1, 2, 3], accounts, adapter: batchAdapter, share, current: {},
  pollIntervalMs: 50,
  api: {
    ...batchApi,
    async importBatch(req) {
      return { jobId: 'job-async', status: 'running', total: 3, completed: 1, succeeded: 1, failed: 0, results: [{ id: 1, success: true, message: '已导入并保存' }] }
    },
    async pollImportBatch(jobId) {
      assert.equal(jobId, 'job-async')
      pollStep++
      if (pollStep === 1) return { jobId, status: 'running', total: 3, completed: 2, succeeded: 1, failed: 1, results: [{ id: 1, success: true, message: '已导入并保存' }, { id: 2, success: false, message: '脚本失败' }] }
      return { jobId, status: 'completed', total: 3, completed: 3, succeeded: 2, failed: 1, results: [{ id: 1, success: true, message: '已导入并保存' }, { id: 2, success: false, message: '脚本失败' }, { id: 3, success: true, message: '已导入并保存' }] }
    },
  },
  isCurrent: () => true,
  onProgress: (c, t) => progressLog.push([c, t]),
})
assert.equal(pollStep, 2)
assert.deepEqual(asyncRes.map(r => r.success), [true, false, true])
assert.ok(progressLog.some(([c, t]) => c === 2 && t === 3))

// 轮询遇 401 停止
const authFailRes = await runBatchImportJob({
  ids: [1, 2], request: { mode: 'replace', patch: { a: 1 } }, pollIntervalMs: 50,
  api: {
    async importBatch() { return { jobId: 'job-401', status: 'running', total: 2, completed: 1, succeeded: 1, failed: 0, results: [{ id: 1, success: true, message: '已导入并保存' }] } },
    async pollImportBatch() { throw { response: { status: 401 } } },
  },
  isCurrent: () => true, onProgress() {},
})
assert.deepEqual(authFailRes.map(r => [r.id, r.success]), [[1, true], [2, false]])
assert.equal(authFailRes[1].message, '登录已失效，剩余账号未导入')

console.log('PASS 分享批量导入：单请求批量提交、异步轮询、replacePaths/deletePaths、逐号保值、部分失败重试、401中止、切号取消、特殊模型转换')
