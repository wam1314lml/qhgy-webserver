import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  stdin: {
    contents: `
export * from './src/utils/fmlRaceTaskHistory';
export * from './src/utils/evtClient';
`,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const mod = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)

const { buildRaceTaskSummary, EvtClient } = mod

// 1. 奇幻果园结构化 meta.task 筛选、元宝模式标记、旧格式 desc 回退、噪音过滤与去重
const t1 = Date.UTC(2026, 11, 4, 2, 10, 0)
const t2 = Date.UTC(2026, 11, 4, 2, 40, 0)
const t3 = Date.UTC(2026, 11, 4, 3, 5, 0)

const modules = [
  {
    module: '奇幻果园公会竞赛',
    events: [
      { id: 'q0', ts: t1 - 30000, module: '奇幻果园公会竞赛', title: '刷新任务池', status: 'success',
        desc: '周期刷新', meta: { action: 'refresh' } },
      { id: 'q1', ts: t1, module: '奇幻果园公会竞赛', title: '接取任务', status: 'success',
        desc: '普通模式 · 任务格3 收获200个苹果（28分）',
        meta: { action: 'accept', task: { slotId: 3, taskName: '收获200个苹果', score: 28, progress: '0/200' } } },
      { id: 'q2', ts: t1 + 10000, module: '奇幻果园公会竞赛', title: '升级任务', status: 'success',
        desc: '消耗 20 元宝 · 任务格3 收获200个苹果（32分）',
        meta: { action: 'upgrade', task: { slotId: 3, taskName: '收获200个苹果', score: 32 } } },
      { id: 'q3', ts: t2, module: '奇幻果园公会竞赛', title: '提交任务', status: 'success',
        desc: '任务格3 收获200个苹果（32分）',
        meta: { action: 'finish', task: { slotId: 3, taskName: '收获200个苹果', score: 32, progress: '200/200' } } },
      // 同 ID 去重
      { id: 'q3', ts: t2, module: '奇幻果园公会竞赛', title: '提交任务', status: 'success',
        desc: '重复事件', meta: { action: 'finish' } },
      // 元宝模式接取
      { id: 'q4', ts: t2 + 15000, module: '奇幻果园公会竞赛', title: '接取任务', status: 'success',
        desc: '元宝模式 · 任务格5 制作10份果艺（26分）',
        meta: { action: 'accept', task: { slotId: 5, taskName: '制作10份果艺', score: 26, progress: '0/10' } } },
      // 放弃/失败/待确认不计入
      { id: 'q5', ts: t2 + 20000, module: '奇幻果园公会竞赛', title: '放弃任务', status: 'success',
        desc: '任务格5 制作10份果艺（26分）', meta: { action: 'abandon' } },
      { id: 'q6', ts: t2 + 25000, module: '奇幻果园公会竞赛', title: '接取任务失败', status: 'failed',
        desc: '普通模式 · 失败原因：已被接取', meta: { action: 'accept' } },
      { id: 'q7', ts: t2 + 30000, module: '奇幻果园公会竞赛', title: '提交任务待确认', status: 'warning',
        desc: '超时未确认' },
      // 无 meta.task 的旧格式回退
      { id: 'q8', ts: t3, module: '奇幻果园公会竞赛', title: '提交任务', status: 'success',
        desc: '任务格1 交付5单居民订单（30分）' },
    ],
  },
  {
    module: '奇幻果园公会竞赛预约',
    events: [
      { id: 'a1', ts: t1 - 5000, module: '奇幻果园公会竞赛预约', title: '预约时间已到', status: 'info', desc: '复核任务格3' },
    ],
  },
  {
    module: '订单系统',
    events: [
      { id: 'o1', ts: t3 + 5000, module: '订单系统', title: '提交任务', status: 'success', desc: '无关模块' },
    ],
  },
]

const summary = buildRaceTaskSummary(modules)
assert.equal(summary.acceptCount, 2)
assert.equal(summary.finishCount, 2)
assert.deepEqual(
  summary.rows.map(r => [r.id, r.action, r.actionLabel, r.tag ?? null, r.task, r.score, r.taskTip ?? null]),
  [
    ['q8', 'finish', '提交任务', null, '交付5单居民订单', '30分', '任务格1'],
    ['q4', 'accept', '接取任务', '元宝', '制作10份果艺', '26分', '任务格5 · 进度 0/10'],
    ['q3', 'finish', '提交任务', null, '收获200个苹果', '32分', '任务格3 · 进度 200/200'],
    ['q1', 'accept', '接取任务', null, '收获200个苹果', '28分', '任务格3 · 进度 0/200'],
  ],
)
assert(summary.rows.every(r => /^\d{2}-\d{2} \d{2}:\d{2}$/.test(r.time)))

// 2. EvtClient.loadAllOlder 自动分页与切号取消
{
  const now = Date.now()
  const calls = []
  const client = new EvtClient(async (path, params) => {
    calls.push({ path, params })
    if (path.endsWith('evt-state')) return { code: 200, data: { success: true, protocol: 2, online: true, modules: {} } }
    if (!params.module) return { code: 200, data: { success: true, protocol: 2, events: [], liveCursor: 'live-0', modules: [{ module: '奇幻果园公会竞赛', count: 600 }] } }
    if (!params.cursor) {
      return { code: 200, data: { success: true, protocol: 2, events: [
        { id: 'p1', ts: now - 1000, module: '奇幻果园公会竞赛', title: '接取任务', status: 'success',
          desc: '普通模式 · 任务格1 收获100个梨（24分）', meta: { action: 'accept', task: { slotId: 1, taskName: '收获100个梨', score: 24 } } },
      ], nextCursor: 'c1', hasMore: true, modules: [{ module: '奇幻果园公会竞赛', count: 600 }] } }
    }
    return { code: 200, data: { success: true, protocol: 2, events: [
      { id: 'p2', ts: now - 2000, module: '奇幻果园公会竞赛', title: '提交任务', status: 'success',
        desc: '任务格1 收获100个梨（24分）', meta: { action: 'finish', task: { slotId: 1, taskName: '收获100个梨', score: 24 } } },
    ], nextCursor: null, hasMore: false, modules: [{ module: '奇幻果园公会竞赛', count: 600 }] } }
  }, () => {}, () => now)

  client.reset(1)
  await client.poll()
  await client.loadAllOlder('奇幻果园公会竞赛')

  const histCalls = calls.filter(c => c.params.module === '奇幻果园公会竞赛')
  assert.equal(histCalls.length, 2)
  assert(histCalls.every(c => c.params.limit === 500))
  assert.equal(client.pages['奇幻果园公会竞赛'].loaded, true)
  assert.equal(client.pages['奇幻果园公会竞赛'].hasMore, false)
  assert.equal(buildRaceTaskSummary(client.store.snapshot()).rows.length, 2)
}

console.log('果园公会竞赛任务汇总表与自动分页检查全部通过。')
