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
const load = (value, platform = 3) => {
  const config = m.deepMerge(m.createDefaultGameConfig(), structuredClone(value))
  m.normalizeGameConfigSelects(config, platform)
  return config
}

const fields = ['hd6009SignEnabled', 'hd6008TaskRewardEnabled', 'hd6008DrawEnabled', 'hd6008GiftEnabled']
const defaults = load({})
for (const key of fields) assert.equal(defaults.activity.hdReward[key], false)

for (const platform of [3, 1]) {
  const page = await loadSharePageModel(root, { platform })
  for (let mask = 0; mask < 32; mask += 1) {
    const expected = {
      ...defaults.activity.hdReward,
      ...Object.fromEntries(['enabled', ...fields].map((key, i) => [key, Boolean(mask & (1 << i))])),
    }
    const config = load({ activity: { hdReward: expected } }, platform)
    assert.deepEqual(load(JSON.parse(JSON.stringify(config)), platform).activity.hdReward, expected)
    assert.deepEqual(page.adapter.preview(defaults, page.adapter.exportConfig(config)).config.activity.hdReward, expected)
    const legacy = page.adapter.preview(config, {
      format: 1,
      project: 'qhgy',
      schemaVersion: 1,
      config: { activity: { hdReward: { hd4811DrawEnabled: true } } },
    }).config
    for (const key of fields) assert.equal(legacy.activity.hdReward[key], expected[key])
  }
}

for (const value of ['true', 'false', 1, 0, [], {}, null]) {
  const config = load({ activity: { hdReward: Object.fromEntries(fields.map(key => [key, value])) } })
  for (const key of fields) assert.equal(config.activity.hdReward[key], false)
}

const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
assert.ok(source.includes('<Divider orientation="left">添金进岁</Divider>'))
for (const key of fields) assert.ok(source.includes(`name="activity.hdReward.${key}"`))
assert.ok(source.includes("handleDiamondCostSwitchChange('activity.hdReward.hd6008GiftEnabled', checked === true)"))
assert.ok(source.includes(':disabled="!config.activity.hdReward.hd6008DrawEnabled"'))
assert.ok(source.includes("| 'activity.hdReward.hd6008GiftEnabled'"))
assert.ok(source.includes('68、198、520'))

const previous = load({
  activity: {
    hdReward: {
      hd4812SignEnabled: true,
      hd4811TaskRewardEnabled: true,
      hd4811DrawEnabled: true,
      hd4811GiftEnabled: true,
      hd3009DrawEnabled: true,
      hd3009GiftEnabled: true,
      hd3010SignEnabled: true,
      hd90DrawEnabled: true,
      hd1002DrawEnabled: true,
    },
  },
})
for (const key of fields) assert.equal(previous.activity.hdReward[key], false)

console.log('PASS 添金进岁前端：32种开关×双渠道保存/分享往返、旧码保留、严格布尔值、购买勾玉确认与聚宝依赖')
