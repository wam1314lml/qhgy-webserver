import assert from 'node:assert/strict'
import fs from 'node:fs'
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

const SWITCHES = [
  'signEnabled', 'taskRewardEnabled', 'friendHelpEnabled', 'diceEnabled', 'rainbowDiceEnabled',
  'donateEnabled', 'roundRewardEnabled', 'fundRewardEnabled', 'openGoldBoxEnabled', 'openSilverBoxEnabled',
  'shopEnabled',
]

const defaults = load({})
for (const key of SWITCHES) assert.equal(defaults.activity.actMonopoly[key], false)
assert.deepEqual(defaults.activity.actMonopoly.rainbowTargetTypes, [6, 9, 7, 5, 4, 8, 3])
assert.equal(defaults.activity.actMonopoly.silverBoxJadeReserve, 0)
assert.deepEqual(defaults.activity.actMonopoly.shopItemIds, [])
assert.equal(defaults.activity.actMonopoly.shopClearBeforeEndMinutes, 30)

for (const platform of [3, 1]) {
  const page = await loadSharePageModel(root, { platform })
  const samples = [
    {
      ...Object.fromEntries(SWITCHES.map(k => [k, true])),
      rainbowTargetTypes: [9, 6, 7],
      silverBoxJadeReserve: 800,
      shopItemIds: [5438, 1, 1101, 2],
      shopClearBeforeEndMinutes: 45,
    },
    {
      ...Object.fromEntries(SWITCHES.map((k, i) => [k, i % 2 === 0])),
      rainbowTargetTypes: [],
      silverBoxJadeReserve: 0,
      shopItemIds: [2, 1010, 5],
      shopClearBeforeEndMinutes: 0,
    },
    {
      ...Object.fromEntries(SWITCHES.map((k, i) => [k, i % 2 === 1])),
      rainbowTargetTypes: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      silverBoxJadeReserve: 9999999,
      shopItemIds: [],
      shopClearBeforeEndMinutes: 1440,
    },
  ]

  for (const expected of samples) {
    const config = load({ activity: { actMonopoly: expected } }, platform)
    assert.deepEqual(load(JSON.parse(JSON.stringify(config)), platform).activity.actMonopoly, expected)
    const exported = page.adapter.exportConfig(config)
    assert.deepEqual(page.adapter.preview(defaults, exported).config.activity.actMonopoly, expected)
    // 旧分享码不含 actMonopoly 时，保留接收方当前配置
    const legacy = page.adapter.preview(config, {
      format: 1,
      project: 'qhgy',
      schemaVersion: 1,
      config: { activity: { hdReward: { hd42SignEnabled: true } } },
    }).config
    assert.deepEqual(legacy.activity.actMonopoly, expected)
  }
}

for (const bad of ['true', 'false', 1, 0, [], {}, null]) {
  const config = load({ activity: { actMonopoly: Object.fromEntries(SWITCHES.map(k => [k, bad])) } })
  for (const key of SWITCHES) assert.equal(config.activity.actMonopoly[key], false)
}

const dirty = load({
  activity: {
    actMonopoly: {
      rainbowTargetTypes: ['9', 6, 9, 0, 10, 'x', null, 7],
      silverBoxJadeReserve: -10,
      shopItemIds: ['1', 5438, 1, 99999, true, '2'],
      shopClearBeforeEndMinutes: 9999,
    },
  },
}).activity.actMonopoly
assert.deepEqual(dirty.rainbowTargetTypes, [9, 6, 7])
assert.equal(dirty.silverBoxJadeReserve, 0)
assert.deepEqual(dirty.shopItemIds, [1, 5438, 2])
assert.equal(dirty.shopClearBeforeEndMinutes, 1440)

// 确认页面模板接入银宝箱勾玉确认弹窗与全部 15 个配置绑定
const vue = fs.readFileSync(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
assert.ok(vue.includes('<Divider orientation="left">缤纷冒险</Divider>'))
assert.ok(vue.includes("handleDiamondCostSwitchChange('activity.actMonopoly.openSilverBoxEnabled'"))
for (const key of [...SWITCHES, 'rainbowTargetTypes', 'silverBoxJadeReserve', 'shopItemIds', 'shopClearBeforeEndMinutes']) {
  assert.ok(vue.includes(`activity.actMonopoly.${key}`), `模板缺少字段绑定: ${key}`)
}

console.log('PASS 缤纷冒险前端：双渠道默认关闭、严格布尔/数组保序/数值边界、保存与分享往返、旧码保值及勾玉确认弹窗检查通过')
