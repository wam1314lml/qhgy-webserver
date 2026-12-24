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
assert.deepEqual(defaults.activity.winterLegend, {
  signEnabled: false,
  taskRewardEnabled: false,
  openSockEnabled: false,
  buyGiftEnabled: false,
  starDrawEnabled: false,
})

const keys = ['signEnabled', 'taskRewardEnabled', 'openSockEnabled', 'buyGiftEnabled', 'starDrawEnabled']

// 全 32 种开关组合 + 双渠道保存重载与配置分享往返
for (const platform of [3, 1]) {
  const page = await loadSharePageModel(root, { platform })
  for (let mask = 0; mask < 32; mask += 1) {
    const winterLegend = Object.fromEntries(keys.map((k, idx) => [k, Boolean(mask & (1 << idx))]))
    const config = load({ activity: { winterLegend } }, platform)
    const reloaded = load(JSON.parse(JSON.stringify(config)), platform)
    assert.deepEqual(reloaded.activity.winterLegend, winterLegend)

    const exported = page.adapter.exportConfig(config)
    const imported = page.adapter.preview(defaults, exported).config
    assert.deepEqual(imported.activity.winterLegend, winterLegend)

    // 旧分享码不含 winterLegend 时，保留接收方当前配置
    const legacy = page.adapter.preview(config, {
      format: 1,
      project: 'qhgy',
      schemaVersion: 1,
      config: { activity: { sweetOrchard: { pickEnabled: true } } },
    }).config
    assert.deepEqual(legacy.activity.winterLegend, winterLegend)
  }
}

// 脏值严格布尔校验
for (const bad of ['true', 'false', 1, 0, [], {}, null]) {
  const cfg = load({
    activity: {
      winterLegend: Object.fromEntries(keys.map((k) => [k, bad])),
    },
  })
  assert.deepEqual(cfg.activity.winterLegend, {
    signEnabled: false,
    taskRewardEnabled: false,
    openSockEnabled: false,
    buyGiftEnabled: false,
    starDrawEnabled: false,
  })
}

// 模板分组、字段绑定与勾玉确认弹窗检查
const vue = fs.readFileSync(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
assert.ok(vue.includes('<Divider orientation="left">冬夜传说</Divider>'))
for (const path of [
  'activity.winterLegend.signEnabled',
  'activity.winterLegend.taskRewardEnabled',
  'activity.winterLegend.openSockEnabled',
  'activity.winterLegend.buyGiftEnabled',
  'activity.winterLegend.starDrawEnabled',
]) {
  assert.ok(vue.includes(path), `模板缺少字段绑定: ${path}`)
}
assert.ok(vue.includes("handleDiamondCostSwitchChange('activity.winterLegend.buyGiftEnabled'"))
assert.ok(vue.includes('| \'activity.winterLegend.buyGiftEnabled\''))

console.log('winterLegend frontend tests passed (32 combinations x 2 channels + dirty values + template checks)')
