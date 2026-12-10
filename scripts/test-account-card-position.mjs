import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'

function loadModule() {
  const snoozeSource = readFileSync(new URL('../src/utils/announcementSnooze.ts', import.meta.url), 'utf8')
    .replace(/^export /gm, '')
  const orderSource = readFileSync(new URL('../src/utils/accountCardOrder.ts', import.meta.url), 'utf8')
    .replace(/^import .*announcementSnooze.*$/m, '')
    .replace(/^export /gm, '')
  const combined = `${snoozeSource}\n${orderSource}\nreturn {
    ACCOUNT_CARD_ORDER_STORAGE_PREFIX,
    resolveAccountCardOrderOwner,
    accountCardOrderStorageKey,
    normalizeAccountCardOrder,
    readAccountCardOrder,
    saveAccountCardOrder,
    clearAccountCardOrder,
    applyAccountCardOrder,
    moveAccountCardToIndex,
  };`
  const compiled = ts.transpileModule(combined, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText
  return new Function(compiled)()
}

function createMemoryStorage() {
  const map = new Map()
  return {
    map,
    getItem(key) { return map.has(key) ? map.get(key) : null },
    setItem(key, value) { map.set(key, String(value)) },
    removeItem(key) { map.delete(key) },
  }
}

const api = loadModule()
const accounts = [
  { id: 101, nickname: '六月草莓茜' },
  { id: 102, nickname: '小草莓茜' },
  { id: 103, nickname: '花艺师A' },
  { id: 104, nickname: '花艺师B' },
  { id: 105, nickname: '花艺师C' },
]

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`PASS ${name}`)
}

test('按网站用户隔离域名本地存储键，并支持持久化读写与清空', () => {
  const storage = createMemoryStorage()
  const ownerA = api.resolveAccountCardOrderOwner({ id: 1001, username: 'alice' })
  const ownerB = api.resolveAccountCardOrderOwner({ id: 1002, username: 'bob' })
  assert.equal(ownerA, 'id:1001')
  assert.equal(ownerB, 'id:1002')
  assert.notEqual(api.accountCardOrderStorageKey(ownerA), api.accountCardOrderStorageKey(ownerB))

  assert.equal(api.saveAccountCardOrder(ownerA, [105, 102, 101, 104, 103], storage), true)
  assert.equal(api.saveAccountCardOrder(ownerB, [103, 101], storage), true)
  assert.deepEqual(api.readAccountCardOrder(ownerA, storage), [105, 102, 101, 104, 103])
  assert.deepEqual(api.readAccountCardOrder(ownerB, storage), [103, 101])

  // 模拟退出登录（仅移除 token/user），不清除顺序偏好
  storage.setItem('token', 'fake')
  storage.removeItem('token')
  assert.deepEqual(api.readAccountCardOrder(ownerA, storage), [105, 102, 101, 104, 103])

  assert.equal(api.clearAccountCardOrder(ownerA, storage), true)
  assert.deepEqual(api.readAccountCardOrder(ownerA, storage), [])
  assert.deepEqual(api.readAccountCardOrder(ownerB, storage), [103, 101])
})

test('在另一台设备删除中间或首位角色后自动往前递进，不留空位', () => {
  const saved = [105, 103, 101, 102, 104]

  // 删除第 2 格的 103：101/102/104 自动前移一格
  const afterMiddleDelete = accounts.filter(a => a.id !== 103)
  const res1 = api.applyAccountCardOrder(afterMiddleDelete, saved)
  assert.deepEqual(res1.ordered.map(a => a.id), [105, 101, 102, 104])
  assert.deepEqual(res1.normalizedOrder, [105, 101, 102, 104])
  assert.equal(res1.pruned, true)
  assert.equal(res1.hasCustomOrder, true)

  // 删除首位 105 与中间 101：103 顶到第 1 格，102/104 自动前移
  const afterFirstAndMidDelete = accounts.filter(a => a.id !== 105 && a.id !== 101)
  const res2 = api.applyAccountCardOrder(afterFirstAndMidDelete, saved)
  assert.deepEqual(res2.ordered.map(a => a.id), [103, 102, 104])
  assert.equal(res2.pruned, true)

  // 全部旧角色都被删掉并新绑了 201、202：旧 ID 清理，新角色按服务端顺序展示
  const res3 = api.applyAccountCardOrder([{ id: 201 }, { id: 202 }], saved)
  assert.deepEqual(res3.ordered.map(a => a.id), [201, 202])
  assert.deepEqual(res3.keptIds, [])
  assert.equal(res3.pruned, true)
})

test('新增角色自动追加到末尾且不打乱已有卡片位置', () => {
  const saved = [104, 102, 101]
  const withNew = [...accounts, { id: 106, nickname: '新角色' }]
  const res = api.applyAccountCardOrder(withNew, saved)
  assert.deepEqual(res.ordered.map(a => a.id), [104, 102, 101, 103, 105, 106])
  assert.equal(res.pruned, false)
})

test('格子位置移动函数支持前移、后移、跳格与边界保护', () => {
  const base = [101, 102, 103, 104, 105]
  assert.deepEqual(api.moveAccountCardToIndex(base, 3, 0), [104, 101, 102, 103, 105])
  assert.deepEqual(api.moveAccountCardToIndex(base, 0, 4), [102, 103, 104, 105, 101])
  assert.deepEqual(api.moveAccountCardToIndex(base, 2, 1), [101, 103, 102, 104, 105])
  assert.deepEqual(api.moveAccountCardToIndex(base, 2, 99), [101, 102, 104, 105, 103])
  assert.deepEqual(api.moveAccountCardToIndex(base, 2, -5), [103, 101, 102, 104, 105])
  assert.deepEqual(api.moveAccountCardToIndex(base, 1, 1), base)
})

test('非法缓存数据与存储异常安全降级，不报错不丢角色', () => {
  const storage = createMemoryStorage()
  const owner = 'id:777'
  const key = api.accountCardOrderStorageKey(owner)

  storage.setItem(key, '{bad json')
  assert.deepEqual(api.readAccountCardOrder(owner, storage), [])

  storage.setItem(key, JSON.stringify({ version: 99, order: [105, 101] }))
  assert.deepEqual(api.readAccountCardOrder(owner, storage), [])

  storage.setItem(key, JSON.stringify({ version: 1, order: [103, '102', -1, 0, 103, 1.5, 101] }))
  assert.deepEqual(api.readAccountCardOrder(owner, storage), [103, 101])

  const brokenStorage = {
    getItem() { throw new Error('denied') },
    setItem() { throw new Error('quota') },
    removeItem() { throw new Error('denied') },
  }
  assert.deepEqual(api.readAccountCardOrder(owner, brokenStorage), [])
  assert.equal(api.saveAccountCardOrder(owner, [102, 101], brokenStorage), false)
  assert.equal(api.clearAccountCardOrder(owner, brokenStorage), false)
})

test('真实 Vue 组件 AccountCardOrderModal 与 ScriptConfig 编译无错且接线完整', () => {
  for (const name of ['AccountCardOrderModal', 'AccountCardPositionButton', 'ScriptConfig']) {
    const source = readFileSync(new URL(`../src/components/${name}.vue`, import.meta.url), 'utf8')
    const { descriptor, errors } = parse(source)
    assert.deepEqual(errors, [], `${name} SFC parse`)
    const script = compileScript(descriptor, { id: `order-${name}` })
    const template = compileTemplate({
      source: descriptor.template.content,
      filename: `${name}.vue`,
      id: `order-${name}`,
      compilerOptions: { bindingMetadata: script.bindings },
    })
    assert.deepEqual(template.errors, [], `${name} template compile`)
  }
  const scriptConfigSource = readFileSync(new URL('../src/components/ScriptConfig.vue', import.meta.url), 'utf8')
  assert.ok(scriptConfigSource.includes('AccountCardOrderModal'))
  assert.ok(scriptConfigSource.includes('AccountCardPositionButton'))
  assert.ok(scriptConfigSource.includes('handleSaveAccountOrder'))
  assert.ok(scriptConfigSource.includes('orderedAccounts'))
})

console.log(`${passed} account card order checks passed`)
