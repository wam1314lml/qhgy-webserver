import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { loadSharePageModel } from './config-share-page-model.mjs'
const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({ stdin: { contents: `
export { normalizeGameConfigSelects } from './src/pages/game-config/normalizeConfigSelects';
export { shareProject } from './src/features/config-share/project';`, resolveDir: root },
bundle: true, write: false, platform: 'node', format: 'esm' })
const m = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
let checks = 0
for (const platform of [1, 3]) {
  const page = await loadSharePageModel(root, { platform }), fresh = () => structuredClone(page.current)
  assert.deepEqual(fresh().activity.actGame2048, { enabled: false, autoClaimEnergy: true, maxMultiple: 16,
    shop: { enabled: false, beforeEndMinutes: 5, shopItemId: 1101 } })
  for (const enabled of [false, true]) for (const autoClaimEnergy of [false, true]) for (const maxMultiple of [1, 4, 8, 16]) {
    const config = fresh(), settings = { enabled, autoClaimEnergy, maxMultiple, shop: { enabled: true, beforeEndMinutes: 3, shopItemId: 1010 } }
    config.activity.actGame2048 = settings
    const saved = JSON.parse(JSON.stringify(config)); m.normalizeGameConfigSelects(saved)
    const imported = page.adapter.preview(fresh(), page.adapter.exportConfig(saved)).config
    assert.deepEqual(imported.activity.actGame2048, settings)
    const old = page.adapter.preview(imported, { format: 1, project: m.shareProject.id, schemaVersion: 1,
      config: { activity: { actBfgq: { enabled: false } } } }).config
    assert.deepEqual(old.activity.actGame2048, settings); checks++
  }
  for (const value of [null, false, 0, 1, 'true']) {
    const config = fresh(); config.activity.actGame2048.enabled = value; config.activity.actGame2048.autoClaimEnergy = value
    config.activity.actGame2048.maxMultiple = 3; config.activity.actGame2048.shop = { enabled: true, beforeEndMinutes: 99999, shopItemId: 999 }
    m.normalizeGameConfigSelects(config)
    assert.deepEqual(config.activity.actGame2048, { enabled: false, autoClaimEnergy: false, maxMultiple: 16,
      shop: { enabled: false, beforeEndMinutes: 1440, shopItemId: 1101 } }); checks++
  }
}
console.log(`PASS 果趣横生双渠道${checks}组配置/保存/分享/旧码保值`)
