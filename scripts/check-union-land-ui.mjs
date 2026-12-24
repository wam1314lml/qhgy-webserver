import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parse } from '@vue/compiler-sfc'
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
  platform: 'node',
  format: 'esm',
})
const helpers = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
)
const { adapter: shareAdapter } = await loadSharePageModel(root)

const load = (value, platform = 3) => {
  const config = helpers.deepMerge(helpers.createDefaultGameConfig(), structuredClone(value))
  helpers.normalizeGameConfigSelects(config, platform)
  return config
}

// 1. 默认值
const defaults = load({})
assert.equal(defaults.union.land.qualityStrategy, 'level')
assert.equal(defaults.union.land.qualityLowStockThreshold, 500)
assert.equal(defaults.union.land.lowStockPlantAllSame, false)
assert.equal(defaults.union.land.lowStockWaitHarvest, false)
assert.equal(defaults.union.land.lowStockWaitMinutes, 5)
assert.equal(defaults.union.land.lowStockSpecificEnabled, false)
assert.deepEqual(defaults.union.land.lowStockSpecificFlowerIds, [])
assert.equal(defaults.union.land.excludeEnabled, false)
assert.deepEqual(defaults.union.land.excludeFlowerIds, [])

// 2. 严格布尔、区间钳制与坏值回退
for (const bad of ['true', 'false', 0, 1, null, [], {}]) {
  const parsed = load({
    union: {
      land: {
        lowStockPlantAllSame: bad,
        lowStockWaitHarvest: bad,
        lowStockSpecificEnabled: bad,
        excludeEnabled: bad,
      },
    },
  }).union.land
  assert.equal(parsed.lowStockPlantAllSame, false)
  assert.equal(parsed.lowStockWaitHarvest, false)
  assert.equal(parsed.lowStockSpecificEnabled, false)
  assert.equal(parsed.excludeEnabled, false)
}

assert.equal(load({ union: { land: { qualityStrategy: 'lowStock' } } }).union.land.qualityStrategy, 'lowStock')
assert.equal(load({ union: { land: { qualityStrategy: 'other' } } }).union.land.qualityStrategy, 'level')
assert.equal(load({ union: { land: { qualityLowStockThreshold: 0 } } }).union.land.qualityLowStockThreshold, 1)
assert.equal(load({ union: { land: { qualityLowStockThreshold: 200000 } } }).union.land.qualityLowStockThreshold, 99999)
assert.equal(load({ union: { land: { qualityLowStockThreshold: '' } } }).union.land.qualityLowStockThreshold, 500)
assert.equal(load({ union: { land: { lowStockWaitMinutes: 0 } } }).union.land.lowStockWaitMinutes, 1)
assert.equal(load({ union: { land: { lowStockWaitMinutes: 9999 } } }).union.land.lowStockWaitMinutes, 999)
assert.equal(load({ union: { land: { lowStockWaitMinutes: '' } } }).union.land.lowStockWaitMinutes, 5)

// 3. 互斥规则：种一地优先于临近收获（保留分钟数）；库存指定优先于排除
const mutex1 = load({
  union: {
    land: {
      plantMode: 'lowStock',
      lowStockPlantAllSame: true,
      lowStockWaitHarvest: true,
      lowStockWaitMinutes: 15,
      lowStockSpecificEnabled: true,
      excludeEnabled: true,
    },
  },
}).union.land
assert.equal(mutex1.lowStockPlantAllSame, true)
assert.equal(mutex1.lowStockWaitHarvest, false)
assert.equal(mutex1.lowStockWaitMinutes, 15)
assert.equal(mutex1.lowStockSpecificEnabled, true)
assert.equal(mutex1.excludeEnabled, false)

// 4. 双渠道水果 ID 校验与允许空数组
for (const platform of [3, 1]) {
  const ids = load({
    union: {
      land: {
        lowStockSpecificFlowerIds: [50001, '51001', '9999999', 'bad'],
        excludeFlowerIds: [50002, '10001'],
      },
    },
  }, platform).union.land
  assert.deepEqual(ids.lowStockSpecificFlowerIds, ['50001', '51001'])
  assert.deepEqual(ids.excludeFlowerIds, ['50002'])

  const emptyIds = load({
    union: {
      land: {
        lowStockSpecificEnabled: true,
        lowStockSpecificFlowerIds: [],
        excludeFlowerIds: [],
      },
    },
  }, platform).union.land
  assert.deepEqual(emptyIds.lowStockSpecificFlowerIds, [])
  assert.deepEqual(emptyIds.excludeFlowerIds, [])
}

// 5. 配置分享往返与旧分享兼容
const custom = load({
  union: {
    land: {
      harvest: true,
      autoPlant: true,
      plantMode: 'lowStock',
      qualityStrategy: 'lowStock',
      qualityLowStockThreshold: 800,
      lowStockThreshold: 1200,
      lowStockPlantAllSame: true,
      lowStockWaitHarvest: false,
      lowStockWaitMinutes: 8,
      lowStockSpecificEnabled: false,
      lowStockSpecificFlowerIds: ['50001'],
      excludeEnabled: true,
      excludeFlowerIds: ['50002'],
    },
  },
})
const exported = shareAdapter.exportConfig(custom)
assert.deepEqual(
  shareAdapter.preview(defaults, exported).config.union.land,
  custom.union.land,
)
const oldShare = {
  format: 1,
  project: 'qhgy',
  schemaVersion: 1,
  config: { union: { land: { harvest: true, autoPlant: true, plantMode: 'lowStock', lowStockThreshold: 600 } } },
}
const mergedOld = shareAdapter.preview(custom, oldShare).config.union.land
assert.equal(mergedOld.lowStockThreshold, 600)
assert.equal(mergedOld.lowStockPlantAllSame, true)
assert.equal(mergedOld.lowStockWaitMinutes, 8)
assert.equal(mergedOld.qualityStrategy, 'lowStock')
assert.equal(mergedOld.qualityLowStockThreshold, 800)
assert.equal(mergedOld.excludeEnabled, true)

// 6. Vue 模板结构与交互检查
const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
const parsed = parse(source)
assert.deepEqual(parsed.errors, [])
const tpl = parsed.descriptor.template?.content ?? ''
for (const token of [
  'name="union.land.qualityStrategy"',
  'name="union.land.qualityLowStockThreshold"',
  'name="union.land.lowStockPlantAllSame"',
  'name="union.land.lowStockWaitHarvest"',
  'name="union.land.lowStockWaitMinutes"',
  'name="union.land.excludeEnabled"',
  'name="union.land.excludeFlowerIds"',
  'name="union.land.lowStockSpecificEnabled"',
  'name="union.land.lowStockSpecificFlowerIds"',
  'if (checked) config.union.land.lowStockWaitHarvest = false',
  'if (checked) config.union.land.lowStockPlantAllSame = false',
  'if (checked) config.union.land.lowStockSpecificEnabled = false',
  'if (checked) config.union.land.excludeEnabled = false',
]) {
  assert.ok(tpl.includes(token), `GameConfigPage.vue 缺少预期控件或互斥绑定: ${token}`)
}

console.log('qhgy union land UI & config-share checks passed')
