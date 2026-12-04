import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { loadSharePageModel } from './config-share-page-model.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({ stdin: { contents: `
  export * from './src/pages/game-config/defaultConfig';
  export * from './src/pages/game-config/normalizeConfigSelects';
  export * from './src/pages/game-config/utils';
`, resolveDir: root }, bundle: true, write: false, format: 'esm', platform: 'node' })
const m = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const load = value => {
  const config = m.deepMerge(m.createDefaultGameConfig(), structuredClone(value))
  m.normalizeGameConfigSelects(config)
  return config
}
const fields = ['signEnabled', 'taskRewardEnabled', 'drawEnabled', 'rewardEnabled', 'shopEnabled']
const defaults = load({})
for (const key of fields) assert.equal(defaults.activity.centenary[key], false)
assert.deepEqual(defaults.activity.centenary.shopItemIds, [])
for (const platform of [3, 1]) {
  const page = await loadSharePageModel(root, { platform })
  for (let mask = 0; mask < 32; mask++) {
    const expected = { ...Object.fromEntries(fields.map((key, i) => [key, !!(mask & (1 << i))])), shopItemIds: [5321, 33107, 31134, 32186] }
    const config = load({ activity: { centenary: expected } })
    assert.deepEqual(load(JSON.parse(JSON.stringify(config))).activity.centenary, expected)
    assert.deepEqual(page.adapter.preview(defaults, page.adapter.exportConfig(config)).config.activity.centenary, expected)
    const legacy = page.adapter.preview(config, { format: 1, project: 'qhgy', schemaVersion: 1,
      config: { activity: { hdReward: { hd42SignEnabled: true } } },
    }).config
    assert.deepEqual(legacy.activity.centenary, expected)
  }
}
for (const value of ['true', 'false', 1, 0, [], {}, null]) {
  const config = load({ activity: { centenary: Object.fromEntries(fields.map(key => [key, value])) } })
  for (const key of fields) assert.equal(config.activity.centenary[key], false)
}
assert.deepEqual(load({ activity: { centenary: { shopItemIds: ['5321', 33107, '5321', true, null, 999] } } }).activity.centenary.shopItemIds, [5321, 33107])
assert.deepEqual(load({ activity: { centenary: { shopEnabled: true, shopItemIds: [] } } }).activity.centenary.shopItemIds, [])
assert.deepEqual(load({ activity: { centenary: { shopItemIds: '5321' } } }).activity.centenary.shopItemIds, [])
console.log('PASS 百日庆典：双渠道64种开关保存/分享往返、旧码保留、严格布尔值、兑换顺序/空选择/去重与白名单')
