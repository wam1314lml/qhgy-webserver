import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { loadSharePageModel } from './config-share-page-model.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  stdin: {
    contents: `
      export * from './src/pages/game-config/defaultConfig';
      export * from './src/pages/game-config/normalizeConfigSelects';
      export * from './src/pages/game-config/utils';
    `,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const m = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const load = (value) => {
  const config = m.deepMerge(m.createDefaultGameConfig(), structuredClone(value))
  m.normalizeGameConfigSelects(config)
  return config
}

const defaults = load({})
const page = await loadSharePageModel(root)
assert.equal(defaults.order.customer.keepGoldTicketOrder, false)
assert.equal(defaults.order.customer.rejectUnmakeableGoldTicketOrder, false)

for (let mask = 0; mask < 32; mask++) {
  const customer = {
    enabled: !!(mask & 1),
    floralCoinEnabled: !!(mask & 2),
    rejectEnabled: !!(mask & 4),
    keepGoldTicketOrder: !!(mask & 8),
    rejectUnmakeableGoldTicketOrder: !!(mask & 16),
  }
  const config = load({ order: { customer } })
  const reloaded = load(JSON.parse(JSON.stringify(config))).order.customer
  assert.equal(reloaded.keepGoldTicketOrder, customer.keepGoldTicketOrder)
  assert.equal(reloaded.rejectUnmakeableGoldTicketOrder, customer.rejectUnmakeableGoldTicketOrder)
  const exported = page.adapter.exportConfig(config)
  assert.deepEqual(
    page.adapter.preview(defaults, exported).config.order.customer,
    config.order.customer,
  )
  const oldShare = {
    format: 1,
    project: 'qhgy',
    schemaVersion: 1,
    config: { order: { customer: { floralCoinEnabled: true, rejectEnabled: false } } },
  }
  const merged = page.adapter.preview(config, oldShare).config.order.customer
  assert.equal(merged.keepGoldTicketOrder, customer.keepGoldTicketOrder)
  assert.equal(merged.rejectUnmakeableGoldTicketOrder, customer.rejectUnmakeableGoldTicketOrder)
}

for (const bad of ['true', 'false', 0, 1, null, [], {}]) {
  const normalized = load({
    order: { customer: { keepGoldTicketOrder: bad, rejectUnmakeableGoldTicketOrder: bad } },
  }).order.customer
  assert.equal(normalized.keepGoldTicketOrder, false)
  assert.equal(normalized.rejectUnmakeableGoldTicketOrder, false)
}

const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
const item = source.match(/<CustomFormItem[\s\S]*?label="金券顾客订单不拒绝"[\s\S]*?<\/CustomFormItem>/)?.[0]
assert.ok(item?.includes('name="order.customer.keepGoldTicketOrder"'))
assert.ok(item?.includes('v-if="config.order.customer.enabled"'))
assert.ok(item?.includes(':checked="config.order.customer.keepGoldTicketOrder"'))
assert.ok(item?.includes('@change="handleCustomerKeepGoldTicketChange"'))
assert.ok(item?.includes('绕过果园币门槛和限时只做3果园币'))
assert.ok(item?.includes('绕过自动拒绝及可种也拒绝'))
assert.ok(item?.includes('仅缺可种植原料时正常参与土地补种'))
assert.ok(item?.includes('实时复核最新金券状态与活动时间'))
assert.ok(source.includes('const handleCustomerKeepGoldTicketChange'))
assert.ok(source.includes('会导致卡订单'))

const childItem = source.match(/<CustomFormItem[\s\S]*?label="不能做的金券订单也拒绝"[\s\S]*?<\/CustomFormItem>/)?.[0]
assert.ok(childItem?.includes('name="order.customer.rejectUnmakeableGoldTicketOrder"'))
assert.ok(childItem?.includes('v-if="config.order.customer.enabled && config.order.customer.keepGoldTicketOrder"'))
assert.ok(childItem?.includes('v-model:checked="config.order.customer.rejectUnmakeableGoldTicketOrder"'))
assert.ok(childItem?.includes('仅对缺少花瓶的金券顾客订单自动拒绝'))
assert.ok(childItem?.includes('水果库存不足或未培育/没种子的金券订单不会拒绝'))
console.log('PASS 顾客金券订单不拒绝与子开关：默认/严格布尔、32种保存分享组合、开启卡单确认弹窗、隐藏保留及旧码兼容')
