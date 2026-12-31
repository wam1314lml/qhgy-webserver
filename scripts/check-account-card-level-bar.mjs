import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'

const req = createRequire(new URL('../package.json', import.meta.url))
const { build } = req('esbuild')

const res = await build({
  stdin: {
    resolveDir: new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'),
    loader: 'ts',
    contents: `
      export * from './src/utils/accountLevel';
      export * from './src/utils/accountAvatar';
      export * from './src/utils/accountFruitCard';
      export * from './src/utils/teamOrderStats';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})

const mod = await import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`)
const now = Date.parse('2026-12-24T10:00:00Z')

// 1. 生效态：正常经验、VIP 特权有效、免广告卡有效
const active = mod.resolveAccountLevelState({
  level: 58,
  lvlExp: 87100000,
  lvlExpMax: 241626000,
  isMaxLevel: false,
  hasPrivilege: true,
  privilegeExpireAt: now + 23 * 86400_000 + 5 * 3600_000,
  hasAdCard: true,
  adCardExpireAt: now + 10 * 86400_000,
}, now)
assert.equal(active.level, 58)
assert.equal(active.hasExp, true)
assert.equal(active.expText, '8710万/2.42亿')
assert.equal(active.percentText, '36%')
assert.equal(active.privilegeStatus, 'active')
assert.equal(active.privilegeLabel, 'VIP')
assert.match(active.privilegeTooltip, /已生效.*剩余 23天5小时/)
assert.equal(active.adCardStatus, 'active')
assert.equal(active.adCardLabel, '免广')
assert.match(active.adCardTooltip, /已生效.*剩余 10天/)

// 2. 到期实时转灰态（即使 hasPrivilege/hasAdCard 旧布尔为 true）
const expired = mod.resolveAccountLevelState({
  level: 41,
  lvlExp: 5343942,
  lvlExpMax: 10800000,
  hasPrivilege: true,
  privilegeExpireAt: now - 60_000,
  hasAdCard: false,
  adCardExpireAt: null,
}, now)
assert.equal(expired.privilegeStatus, 'inactive')
assert.match(expired.privilegeTooltip, /已过期/)
assert.equal(expired.adCardStatus, 'inactive')
assert.equal(expired.adCardTooltip, '免广告卡：未开通')

// 3. 满级 70 级
const maxed = mod.resolveAccountLevelState({
  level: 70,
  lvlExp: 0,
  lvlExpMax: 0,
  isMaxLevel: true,
}, now)
assert.equal(maxed.isMaxLevel, true)
assert.equal(maxed.progressPercent, 100)
assert.equal(maxed.expText, '已满级')
assert.equal(maxed.percentText, 'MAX')

// 4. 旧脚本未同步兼容态：绝不伪造 0 经验或未开通
const legacy = mod.resolveAccountLevelState({ level: 36 }, now)
assert.equal(legacy.hasExp, false)
assert.equal(legacy.expText, '待同步')
assert.equal(legacy.percentText, '')
assert.equal(legacy.privilegeStatus, 'unknown')
assert.equal(legacy.adCardStatus, 'unknown')

// 5. 头像白名单映射与首字降级
assert.equal(mod.extractAccountAvatarId({ playerAttrs: { avatar: '14001' } }), '14001')
assert.equal(mod.extractAccountAvatarId({ playerAttrs: { avatar: '../evil' } }), null)
assert.equal(mod.resolveAccountAvatarUrl('14001'), '/user-heads/14001.png')
assert.equal(mod.resolveAccountAvatarUrl('999999'), '')
assert.equal(mod.getAccountFallbackInitial('s10.清甜小果农'), '清')
assert.equal(mod.getAccountFallbackInitial(''), '果')

// 6. 果灵统计跨日隔离
const todayElves = mod.getTodayElvesStats({ date: '2026-12-24', harvest: 15, harvestMax: 30, steal: 3, stealMax: 4 }, '2026-12-24')
assert.deepEqual(todayElves, { hasElvesStats: true, elvesHarvest: 15, elvesHarvestMax: 30, elvesSteal: 3, elvesStealMax: 4 })
const staleElves = mod.getTodayElvesStats({ date: '2026-12-23', harvest: 15, harvestMax: 30, steal: 3, stealMax: 4 }, '2026-12-24')
assert.deepEqual(staleElves, { hasElvesStats: true, elvesHarvest: 0, elvesHarvestMax: 30, elvesSteal: 0, elvesStealMax: 4 })
const missingElves = mod.getTodayElvesStats(null, '2026-12-24')
assert.equal(missingElves.hasElvesStats, false)

// 7. 确认 32 张头像清单均有实体文件
const manifest = JSON.parse(await readFile(new URL('../src/data/user-heads.json', import.meta.url), 'utf8'))
assert.equal(Object.keys(manifest).length, 32)
for (const url of Object.values(manifest)) {
  const bytes = await readFile(new URL(`../public${url}`, import.meta.url))
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
}

// 8. 校验勾玉/道具等紧凑数值格式化：10 万以下保留完整整数，10 万及以上四舍五入取万
const scriptConfigSrc = await readFile(new URL('../src/components/ScriptConfig.vue', import.meta.url), 'utf8')
const fnMatch = scriptConfigSrc.match(/const formatCompactCount = \([\s\S]*?\n\}/)
assert.ok(fnMatch, 'ScriptConfig.vue 缺少 formatCompactCount')
const fnBundle = await build({
  stdin: {
    loader: 'ts',
    contents: `export ${fnMatch[0]}`,
  },
  bundle: false,
  write: false,
  format: 'esm',
})
const { formatCompactCount } = await import(`data:text/javascript;base64,${Buffer.from(fnBundle.outputFiles[0].text).toString('base64')}`)
assert.equal(formatCompactCount(0), '0')
assert.equal(formatCompactCount(4540), '4540')
assert.equal(formatCompactCount(14405), '14405')
assert.equal(formatCompactCount(92340), '92340')
assert.equal(formatCompactCount(99999), '99999')
assert.equal(formatCompactCount(100000), '10万')
assert.equal(formatCompactCount(175320), '17.5万')
assert.equal(formatCompactCount(175680), '17.6万')
assert.equal(formatCompactCount(100000000), '1亿')

// 9. 果卡解析（含未过期合计、实时过期剔除、0 卡、标量兼容与旧脚本待同步）
const activeFruitCards = mod.resolveAccountFruitCardState({
  fruitCard: 4,
  fruitCards: [
    { iid: 947, name: '红包雨果卡', num: 1, expireAt: now + 5 * 86400_000 + 2 * 3600_000 },
    { iid: 994, name: '随机水果卡', num: 2, expireAt: now + 12 * 86400_000 },
    { iid: 993, name: '专属水果卡', num: 1, expireAt: now - 60_000 }, // 已过期，前端实时剔除
    { iid: 1516, name: '咕咕农场实体卡', num: 1, expireAt: null },
  ],
}, now)
assert.equal(activeFruitCards.hasFruitCard, true)
assert.equal(activeFruitCards.fruitCard, 4)
assert.equal(activeFruitCards.fruitCards.length, 3)
assert.match(activeFruitCards.fruitCardTooltip, /果卡：4｜红包雨果卡 ×1（剩5天2小时）、随机水果卡 ×2（剩12天）、咕咕农场实体卡 ×1/)

const allExpiredFruitCards = mod.resolveAccountFruitCardState({
  fruitCard: 1,
  fruitCards: [{ iid: 994, name: '随机水果卡', num: 1, expireAt: now - 1000 }],
}, now)
assert.equal(allExpiredFruitCards.hasFruitCard, true)
assert.equal(allExpiredFruitCards.fruitCard, 0)
assert.equal(allExpiredFruitCards.fruitCards.length, 0)

const scalarFruitCard = mod.resolveAccountFruitCardState({ fruitCard: 3 }, now)
assert.equal(scalarFruitCard.hasFruitCard, true)
assert.equal(scalarFruitCard.fruitCard, 3)
assert.equal(scalarFruitCard.fruitCardTooltip, '果卡：3')

const legacyFruitCard = mod.resolveAccountFruitCardState({ level: 36 }, now)
assert.equal(legacyFruitCard.hasFruitCard, false)
assert.equal(legacyFruitCard.fruitCard, 0)
assert.equal(legacyFruitCard.fruitCardTooltip, '果卡数量待脚本同步')

// 10. 确认果卡官方图标 PNG 完整存在且角色卡片已接入
const fruitCardIconBytes = await readFile(new URL('../public/game-items/qhgy/993.png', import.meta.url))
assert.equal(fruitCardIconBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
assert.match(scriptConfigSrc, /fruitCard:\s*'\/game-items\/qhgy\/993\.png'/)
assert.match(scriptConfigSrc, /resolveAccountFruitCardState/)
assert.match(scriptConfigSrc, /bag-mini-row is-cols-3/)
assert.match(scriptConfigSrc, /bag-mini-row is-cols-4/)

console.log('PASS qhgy 角色卡片等级经验条 / 特权 / 头像 / 果灵 / 果卡 / 数值格式化单测全部通过')
