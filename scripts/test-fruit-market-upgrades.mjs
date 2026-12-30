/**
 * 奇幻果园前端果市升级项回归校验：
 * 1. 验证 fruitGoldPerGroup（379 种水果最低市场金币价 × 组大小）
 * 2. 验证 flowerSellProfile.ts 纯逻辑（规则作用域重叠、培育集汇总、最终价展平、5 平台徽标、同步摘要）
 * 3. 使用 @vue/compiler-sfc 编译校验全部 8 个新增/修改的 Vue 组件，并校验 QHGY 术语与 10×10 契约无回归
 */
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parse, compileTemplate } from '@vue/compiler-sfc'

const root = fileURLToPath(new URL('../', import.meta.url))

const bundled = await build({
  stdin: {
    contents: `
export * from './src/utils/fruitCatalog';
export * from './src/utils/flowerMarket';
export * from './src/utils/flowerSellProfile';
`,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  define: {
    'import.meta.env.BASE_URL': '"/"',
  },
})

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`
)

// 1. fruitGoldPerGroup
assert.equal(mod.ALL_MARKET_FRUIT_IDS.length, 379)
assert.equal(mod.fruitGoldPerGroup(50001), 36 * 25)
assert.equal(mod.fruitGoldPerGroup(50001, 10), 36 * 10)
assert.equal(mod.fruitGoldPerGroup(99999999), null)

// 2. flowerSellProfile helpers
assert.equal(mod.MAX_FLOWERS_PER_PROFILE, 500)
assert.equal(mod.ruleScopesOverlap(undefined, [1]), true)
assert.equal(mod.ruleScopesOverlap([1, 2], [2, 3]), true)
assert.equal(mod.ruleScopesOverlap([1], [2]), false)

const cultSet = mod.resolveCultivatedSet(
  [
    { cultivatedFlowerIds: [50001, 50002] },
    { cultivatedFlowerIds: [50002, 50003] },
  ],
  null,
)
assert.deepEqual([...cultSet].sort((a, b) => a - b), [50001, 50002, 50003])
assert.deepEqual([...mod.resolveCultivatedSet([], [50005])], [50005])
assert.equal(mod.resolveCultivatedSet([], null), null)

assert.deepEqual(mod.channelBadge(0), { text: '密', tone: 'official' })
assert.deepEqual(mod.channelBadge(1), { text: '支', tone: 'alipay' })
assert.deepEqual(mod.channelBadge(2), { text: '抖', tone: 'douyin' })
assert.deepEqual(mod.channelBadge(3), { text: '微', tone: 'official' })
assert.deepEqual(mod.channelBadge(4), { text: '机', tone: 'channel' })
assert.deepEqual(mod.channelBadge(99), { text: '他', tone: 'other' })

const rows = mod.resolveProfileFinalPrices({
  id: 'p1',
  name: '默认',
  enabled: true,
  autoBindAll: true,
  version: 1,
  flowerCount: 2,
  activeFlowerCount: 2,
  boundAccountIds: [],
  updatedAt: null,
  settings: { usePassword: true, passwordMinPrice: 0, buyPutEnabled: false, buyPutDailyLimit: 0 },
  rules: [
    {
      id: 'r1',
      name: '基础',
      pricePerGroup: 3,
      enabled: true,
      flowers: [
        { flowerId: 50001, flowerName: '水蜜桃' },
        { flowerId: 50002, flowerName: '白桃', pricePerGroup: 6 },
      ],
    },
  ],
})
assert.equal(rows.length, 2)
assert.equal(rows[0].pricePerGroup, 3)
assert.equal(rows[1].pricePerGroup, 6)
assert.equal(
  mod.rulePriceRangeText({
    id: 'r1',
    name: '',
    pricePerGroup: 3,
    enabled: true,
    flowers: [
      { flowerId: 50001, flowerName: '水蜜桃' },
      { flowerId: 50002, flowerName: '白桃', pricePerGroup: 6 },
    ],
  }),
  '3–6',
)
assert.match(
  mod.syncSummaryText({ total: 3, attempted: 3, synced: 2, pending: 1, blocked: 0, details: [] }),
  /2 个账号立即生效.*1 个交割中账号/,
)

// 3. 编译校验全部 8 个组件 + 术语/契约回归检查
const vueFiles = [
  'src/components/FlowerSellConsole.vue',
  'src/components/FlowerSellRuleModal.vue',
  'src/components/FlowerMarket.vue',
  'src/components/FlowerInventoryPicker.vue',
  'src/components/FlowerQuoteShop.vue',
  'src/components/FlowerAutoRestock.vue',
  'src/components/TradeEligibilityChecks.vue',
  'src/components/admin/FlowerMarketAdmin.vue',
]

const forbiddenGardenTerms = ['花币', '元宝', 'FlowerImage', 'getFlowerPickerOptions', '25朵']

for (const rel of vueFiles) {
  const src = await readFile(new URL(`../${rel}`, import.meta.url), 'utf8')
  const parsed = parse(src)
  assert.deepEqual(parsed.errors, [], `SFC parse error in ${rel}`)
  const compiled = compileTemplate({
    source: parsed.descriptor.template.content,
    filename: rel,
    id: rel.replace(/[^a-z0-9]/gi, '-'),
  })
  assert.deepEqual(compiled.errors, [], `Template compile error in ${rel}`)

  for (const term of forbiddenGardenTerms) {
    assert.equal(src.includes(term), false, `Found forbidden Garden term "${term}" in ${rel}`)
  }
}

const restockSrc = await readFile(new URL('../src/components/FlowerAutoRestock.vue', import.meta.url), 'utf8')
assert.ok(restockSrc.includes('maxGroupsPerFlowerPerRound: 10'))
assert.ok(restockSrc.includes('maxFlowersPerOrder: 10'))
assert.ok(restockSrc.includes('const defaultPrice = 1'))
assert.ok(restockSrc.includes('@eligibility="onDraftEligibility"'))
assert.ok(restockSrc.includes('fruitGoldPerGroup'))

const shopSrc = await readFile(new URL('../src/components/FlowerQuoteShop.vue', import.meta.url), 'utf8')
assert.ok(shopSrc.includes('@eligibility="onBuyerEligibility"'))
assert.ok(shopSrc.includes('fruitGoldPerGroup'))
assert.ok(shopSrc.includes('goldShortage'))

const pickerSrc = await readFile(new URL('../src/components/FlowerInventoryPicker.vue', import.meta.url), 'utf8')
assert.ok(pickerSrc.includes('<option value="quality">按品质</option>'))
assert.ok(pickerSrc.includes('inventory-quality-tag'))

const adminSrc = await readFile(new URL('../src/components/admin/FlowerMarketAdmin.vue', import.meta.url), 'utf8')
assert.ok(adminSrc.includes('async function loadSettings()'))
assert.ok(adminSrc.includes('async function loadStats()'))
assert.ok(adminSrc.includes('async function loadOrders()'))

console.log(`PASS 前端果市升级项回归校验（379 种水果金币、sellProfile 工具、${vueFiles.length} 个 Vue 组件编译与术语契约）`)
