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

const defaults = load({})
assert.deepEqual(defaults.activity.sweetOrchard, { pickEnabled: false, rewardEnabled: false })
assert.deepEqual(defaults.activity.redPacketRain, { enabled: false, shareEnabled: false })
assert.deepEqual(defaults.activity.goodLuckCall, {
  playEnabled: false,
  signEnabled: false,
  boxRewardEnabled: false,
  shopEnabled: false,
  shopItemIds: [],
  shopClearBeforeEndMinutes: 30,
})

for (const platform of [3, 1]) {
  const page = await loadSharePageModel(root, { platform })
  const samples = [
    {
      sweetOrchard: { pickEnabled: true, rewardEnabled: true },
      redPacketRain: { enabled: true, shareEnabled: true },
      goodLuckCall: {
        playEnabled: true,
        signEnabled: true,
        boxRewardEnabled: true,
        shopEnabled: true,
        shopItemIds: [33996, 32143, 5316, 4001210, 1, 1101],
        shopClearBeforeEndMinutes: 45,
      },
    },
    {
      sweetOrchard: { pickEnabled: true, rewardEnabled: false },
      redPacketRain: { enabled: false, shareEnabled: true },
      goodLuckCall: {
        playEnabled: false,
        signEnabled: true,
        boxRewardEnabled: false,
        shopEnabled: true,
        shopItemIds: [13050, 12028, 15015, 2],
        shopClearBeforeEndMinutes: 0,
      },
    },
  ]

  for (const expected of samples) {
    const config = load({ activity: expected }, platform)
    const reloaded = load(JSON.parse(JSON.stringify(config)), platform)
    assert.deepEqual(reloaded.activity.sweetOrchard, expected.sweetOrchard)
    assert.deepEqual(reloaded.activity.redPacketRain, expected.redPacketRain)
    assert.deepEqual(reloaded.activity.goodLuckCall, expected.goodLuckCall)

    const exported = page.adapter.exportConfig(config)
    const imported = page.adapter.preview(defaults, exported).config
    assert.deepEqual(imported.activity.sweetOrchard, expected.sweetOrchard)
    assert.deepEqual(imported.activity.redPacketRain, expected.redPacketRain)
    assert.deepEqual(imported.activity.goodLuckCall, expected.goodLuckCall)

    // 旧分享码不含新活动字段时，保留接收方当前配置
    const legacy = page.adapter.preview(config, {
      format: 1,
      project: 'qhgy',
      schemaVersion: 1,
      config: { activity: { hdReward: { hd42SignEnabled: true } } },
    }).config
    assert.deepEqual(legacy.activity.sweetOrchard, expected.sweetOrchard)
    assert.deepEqual(legacy.activity.redPacketRain, expected.redPacketRain)
    assert.deepEqual(legacy.activity.goodLuckCall, expected.goodLuckCall)
  }
}

// 脏值严格布尔 + 商店白名单保序去重 + 数值边界
for (const bad of ['true', 'false', 1, 0, [], {}, null]) {
  const cfg = load({
    activity: {
      sweetOrchard: { pickEnabled: bad, rewardEnabled: bad },
      redPacketRain: { enabled: bad, shareEnabled: bad },
      goodLuckCall: { playEnabled: bad, signEnabled: bad, boxRewardEnabled: bad, shopEnabled: bad },
    },
  })
  assert.deepEqual(cfg.activity.sweetOrchard, { pickEnabled: false, rewardEnabled: false })
  assert.deepEqual(cfg.activity.redPacketRain, { enabled: false, shareEnabled: false })
  assert.equal(cfg.activity.goodLuckCall.playEnabled, false)
  assert.equal(cfg.activity.goodLuckCall.signEnabled, false)
  assert.equal(cfg.activity.goodLuckCall.boxRewardEnabled, false)
  assert.equal(cfg.activity.goodLuckCall.shopEnabled, false)
}

const dirty = load({
  activity: {
    goodLuckCall: {
      shopItemIds: ['33996', 5316, 33996, 99999, true, '4001217', null, 1],
      shopClearBeforeEndMinutes: -5,
    },
  },
}).activity.goodLuckCall
assert.deepEqual(dirty.shopItemIds, [33996, 5316, 4001217, 1])
assert.equal(dirty.shopClearBeforeEndMinutes, 0)

const dirtyMax = load({
  activity: {
    goodLuckCall: { shopClearBeforeEndMinutes: 5000 },
  },
}).activity.goodLuckCall
assert.equal(dirtyMax.shopClearBeforeEndMinutes, 1440)

// 检查页面模板分组与全部 10 个字段绑定
const vue = fs.readFileSync(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
assert.ok(vue.includes('<Divider orientation="left">甜韵果园</Divider>'))
assert.ok(vue.includes('<Divider orientation="left">红包雨</Divider>'))
assert.ok(vue.includes('<Divider orientation="left">好韵相伴</Divider>'))
for (const path of [
  'activity.sweetOrchard.pickEnabled',
  'activity.sweetOrchard.rewardEnabled',
  'activity.redPacketRain.enabled',
  'activity.redPacketRain.shareEnabled',
  'activity.goodLuckCall.playEnabled',
  'activity.goodLuckCall.signEnabled',
  'activity.goodLuckCall.boxRewardEnabled',
  'activity.goodLuckCall.shopEnabled',
  'activity.goodLuckCall.shopItemIds',
  'activity.goodLuckCall.shopClearBeforeEndMinutes',
]) {
  assert.ok(vue.includes(path), `模板缺少字段绑定: ${path}`)
}

console.log('PASS 甜韵果园/红包雨/好韵相伴前端：双渠道默认关闭、严格布尔/白名单保序/边界钳位、保存与分享往返及旧码保值检查通过')
