import type { GameConfig } from './types'
import { normalizeFmlShop } from './fmlShopRules'
import { normalizeActivityShop } from './activityShop'
import {
  actDessertSpeedOptions,
  actElimSpeedOptions,
  actMerge2SpeedOptions,
  actSpoolSpeedOptions,
  artSellModeOptions,
  buyModeOptions,
  fishFunSpeedOptions,
  flowerCountOptions,
  flowerQualityOptions,
  fmlRaceDiamondRefreshTypeOptions,
  landGroupSizeOptions,
  getFlowerPickerOptions,
  getSpecifiedArtsFullPickerOptions,
  plantingModeOptions,
  priceIndexOptions,
  putModeOptions,
  qualitySpecificModeOptions,
  stealModeOptions,
  unionLandPlantModeOptions,
} from './options'
import { ensureMultiSelectValue, ensureSingleSelectValue } from '../../utils/selectDefaults'
import { normalizeSelectedElvesIds } from './elfPlantRules'
import { getGameCatalog } from './channelCatalog'
import { QHGY_FLORAL_SHOP_CATALOG_VERSION } from './migrationVersions'
import { normalizeFmlRaceAcceptRules } from './fmlRaceAcceptRules'

const DEFAULT_LOW_STOCK_THRESHOLD = 500
const DEFAULT_UNION_LAND_LOW_STOCK_THRESHOLD = 1000
const DEFAULT_FREE_STYLE_TEMPLATE = '我的方案A'
const MAX_FREE_STYLE_TEMPLATES = 5
const FIXED_FREE_STYLE_TEMPLATE_NAMES = [
  '我的方案A',
  '我的方案B',
  '我的方案C',
  '我的方案D',
  '我的方案E',
]
const QHGY_FREE_STYLE_LAND_ID_SET = new Set(
  Array.from({ length: 64 }, (_, index) => String(1001 + index)),
)

const LEGACY_FML_RACE_TASK_TYPE_MAP: Record<string, string> = {
  '2004': '20036',
  '3006': '20009',
  '3016': '20007',
  '3017': '20005',
  '3018': '20011',
  '3023': '20010',
  '3030': '20019',
  '3034': '20045',
  '3035': '20015',
  '3036': '20046',
  '3044': '20003',
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

/** 刷新品质只接受1～5；缺字段沿用各自默认，显式空选或坏值不扩大刷新范围。 */
function normalizeImperialRefreshQualities(value: unknown, fallback = [1, 2, 3, 4, 5]): number[] {
  if (value === undefined) return [...fallback]
  if (!Array.isArray(value)) return []
  return [...new Set(value
    .filter(item => typeof item === 'number' || typeof item === 'string' && item.trim())
    .map(Number).filter(item => Number.isInteger(item) && item >= 1 && item <= 5))]
    .sort((a, b) => a - b)
}

/** 默认值深度合并前处理显式坏值，防止null恢复默认广告开关/品质。 */
export function prepareImperialTributeQualities(config: unknown): void {
  const root = asRecord(config)
  const activity = asRecord(root?.activity)
  const tribute = asRecord(activity?.imperialTribute)
  if (tribute && Object.prototype.hasOwnProperty.call(tribute, 'jadeRefreshQualities')) {
    tribute.jadeRefreshQualities = normalizeImperialRefreshQualities(tribute.jadeRefreshQualities)
  }
  if (tribute && Object.prototype.hasOwnProperty.call(tribute, 'adRefreshQualities')) {
    tribute.adRefreshQualities = normalizeImperialRefreshQualities(tribute.adRefreshQualities, [5])
  }
  if (tribute && tribute.adRefreshEnabled !== undefined) {
    tribute.adRefreshEnabled = tribute.adRefreshEnabled === true
  }
}

/** 在默认配置参与深度合并前迁移旧花园世界任务 type，避免默认新键掩盖旧自定义值。 */
export function migrateLegacyFmlRaceTaskPriority(config: unknown): void {
  const root = asRecord(config)
  const union = asRecord(root?.union)
  const fmlRace = asRecord(union?.fmlRace)
  const priority = asRecord(fmlRace?.taskTypePriority)
  if (!fmlRace || !priority) return

  for (const [legacyKey, qhgyKey] of Object.entries(LEGACY_FML_RACE_TASK_TYPE_MAP)) {
    if (priority[qhgyKey] === undefined && priority[legacyKey] !== undefined) {
      priority[qhgyKey] = priority[legacyKey]
    }
  }
}

/**
 * 必须在默认配置深度合并前调用：旧花园世界 Shop6 与奇幻果园百果园存在重叠 ID，
 * 未带本目录标记的 itemIds 无法安全判别，只能清空后让用户重新选择。
 */
export function migrateLegacyFloralShopCatalog(config: unknown): void {
  const root = asRecord(config)
  const basic = asRecord(root?.basic)
  const shop = asRecord(basic?.shop)
  const floralShop = asRecord(shop?.floralShop)
  if (!floralShop) return

  if (floralShop.catalogVersion !== QHGY_FLORAL_SHOP_CATALOG_VERSION) {
    floralShop.itemIds = []
  }
  floralShop.catalogVersion = QHGY_FLORAL_SHOP_CATALOG_VERSION
}

function normalizeAllowedStringIds(value: unknown, allowedValues: Set<string>): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(
    value
      .map((item) => String(item).trim())
      .filter((item) => item && allowedValues.has(item)),
  ))
}

function normalizeAllowedNumberIds(value: unknown, allowedValues: Set<string>): number[] {
  return normalizeAllowedStringIds(value, allowedValues).map(Number)
}

function normalizeAllowedMultiSelect(
  value: unknown,
  options: Array<{ value: string | number; disabled?: boolean }>,
  allowedValues: Set<string>,
): string[] {
  return ensureMultiSelectValue(normalizeAllowedStringIds(value, allowedValues), options)
}

function normalizeFreeStyleLands(value: unknown, flowerIds: Set<string>): Record<string, number | string> {
  const source = asRecord(value)
  if (!source) return {}

  const lands: Record<string, number | string> = {}
  for (const [landId, flowerId] of Object.entries(source)) {
    const normalizedFlowerId = String(flowerId ?? '').trim()
    if (!QHGY_FREE_STYLE_LAND_ID_SET.has(landId) || !flowerIds.has(normalizedFlowerId)) {
      continue
    }
    lands[landId] = Number(normalizedFlowerId)
  }
  return lands
}

function normalizeFmlRaceTaskTypePriority(value: unknown, platform?: unknown): Record<string, number> {
  const { fmlRaceTaskTypes, defaultFmlRaceTaskTypePriority } = getGameCatalog(platform)
  const source = asRecord(value) ?? {}
  const normalized = Object.fromEntries(fmlRaceTaskTypes.map(({ key }) => {
    const numberValue = Number(source[key])
    const fallback = Number(defaultFmlRaceTaskTypePriority[key] ?? 0)
    const priority = Number.isFinite(numberValue)
      ? Math.min(99, Math.max(0, Math.floor(numberValue)))
      : fallback
    return [key, priority]
  }))

  // 保留未来静态表 type 与 default 等用户自定义键；旧花园 type 已在前置迁移中
  // 转换为 QHGY type，本身不再写回，避免继续污染配置。
  for (const [key, rawValue] of Object.entries(source)) {
    if (Object.hasOwn(LEGACY_FML_RACE_TASK_TYPE_MAP, key)) continue
    if (Object.hasOwn(normalized, key)) continue
    if (key !== 'default' && !/^\d+$/.test(key)) continue
    const numberValue = Number(rawValue)
    if (!Number.isFinite(numberValue)) continue
    normalized[key] = Math.min(99, Math.max(0, Math.floor(numberValue)))
  }
  return normalized
}

function normalizeThreshold(value: unknown): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return DEFAULT_LOW_STOCK_THRESHOLD
  return Math.min(999999, Math.max(1, Math.floor(numberValue)))
}

function normalizeUnionLandLowStockThreshold(value: unknown): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return DEFAULT_UNION_LAND_LOW_STOCK_THRESHOLD
  return Math.min(9999999, Math.max(1, Math.floor(numberValue)))
}

function normalizeUnionLandQualityLowStockThreshold(value: unknown): number {
  const numberValue = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')
    ? Number(value) : NaN
  return Number.isFinite(numberValue) ? Math.min(99999, Math.max(1, Math.floor(numberValue))) : 500
}

function normalizeUnionLandWaitMinutes(value: unknown): number {
  const numberValue = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')
    ? Number(value) : NaN
  return Number.isFinite(numberValue) ? Math.min(999, Math.max(1, Math.floor(numberValue))) : 5
}

function normalizePlayerNames(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(value.map((item) => String(item).trim()).filter(Boolean)),
  )
}

function normalizeDeleteUnclaimedMinutes(value: unknown): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return 60
  return Math.min(999, Math.max(1, Math.floor(numberValue)))
}

function normalizeDiamondUpgradeReserve(value: unknown): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return 0
  return Math.min(9999999, Math.max(0, Math.floor(numberValue)))
}

function normalizeGuildRaceTaskPriority(value: unknown): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return 3
  return Math.min(10, Math.max(1, Math.floor(numberValue)))
}

function normalizeSpeedUpTicketScenes(value: unknown): Array<'normal' | 'elves'> {
  if (!Array.isArray(value)) return ['normal', 'elves']
  return Array.from(
    new Set(value.filter((scene): scene is 'normal' | 'elves' => scene === 'normal' || scene === 'elves')),
  )
}

function normalizeSpeedUpTicketMode(value: unknown): 'dailyLimit' | 'remainingMinutes' {
  return value === 'remainingMinutes' ? 'remainingMinutes' : 'dailyLimit'
}

function normalizeSpeedUpTicketNumber(
  value: unknown,
  fallback: number,
  max: number,
): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return fallback
  return Math.min(max, Math.max(0, Math.floor(numberValue)))
}

function normalizeFlowerQualities(value: unknown): number[] {
  const allowedValues = new Set(flowerQualityOptions.map((option) => Number(option.value)))
  const normalized = Array.isArray(value)
    ? value
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && allowedValues.has(item))
    : []
  const uniqueValues = Array.from(new Set(normalized))
  return uniqueValues.length > 0
    ? uniqueValues
    : [Number(flowerQualityOptions[0]?.value ?? 1)]
}

function normalizeArtOptionValues(
  value: unknown,
  options: Array<{ value: string | number }>,
): string[] {
  const allowedValues = new Set(options.map((option) => String(option.value)))
  const normalized = Array.isArray(value)
    ? value
        .map((item) => String(item))
        .filter((item) => allowedValues.has(item))
    : []
  const uniqueValues = Array.from(new Set(normalized))
  if (uniqueValues.length > 0) return uniqueValues
  return options[0] ? [String(options[0].value)] : []
}

// 必须在补默认值/合并分享码前迁移，避免旧右侧选择被默认左侧覆盖。
export function migrateLegacyFlowerCompeteSelection(value: unknown): void {
  const root = asRecord(value)
  const activity = asRecord(root?.activity)
  const settings = asRecord(activity?.flowerCompete)
  if (!settings) return
  if (Object.hasOwn(settings, 'selectIndex')) {
    const raw = settings.selectIndex
    const index = (typeof raw === 'number' || typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN
    settings.selectIndex = [0, 1].includes(index) ? index : 0
    if (![0, 1].includes(index)) settings.autoSelect = false
  } else if (Object.hasOwn(settings, 'selectFlowerId')) {
    const raw = settings.selectFlowerId
    const id = (typeof raw === 'number' || typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN
    const index = [5301, 5302].indexOf(id)
    settings.selectIndex = index >= 0 ? index : 0
    if (index < 0) settings.autoSelect = false
  }
  delete settings.selectFlowerId
}

/** 旧好友策略只迁移实际存在的字段，供保存和旧分享码共用。 */
export function migrateMarketFriendFilters(config: any): void {
  const market = config?.plant?.market
  if (!market || typeof market !== 'object' || Array.isArray(market)) return
  if (market.buyMode === 'friend' || market.buyMode === 'excludeFriend') {
    market.buyFriendEnabled = market.buyMode === 'friend'
    market.excludeFriendEnabled = market.buyMode === 'excludeFriend'
    market.buyMode = 'all'
  }
}

/** 配置页所有单选/多选为空时，补齐为对应选项列表的第一项 */
export function normalizeGameConfigSelects(config: GameConfig, platform?: unknown): void {
  const { elfOptions, flowerArtOptions, floralShopAllOptions } = getGameCatalog(platform)
  const QHGY_FLOWER_OPTIONS = getFlowerPickerOptions(undefined, platform)
  const QHGY_FLOWER_ID_SET = new Set(QHGY_FLOWER_OPTIONS.map((option) => String(option.value)))
  const QHGY_ELF_ID_SET = new Set(elfOptions.map((option) => String(option.value)))
  const QHGY_VASE_ID_SET = new Set(flowerArtOptions.map((option) => String(option.value)))
  const QHGY_ART_OPTIONS = getSpecifiedArtsFullPickerOptions(undefined, platform)
  const QHGY_ART_ID_SET = new Set(QHGY_ART_OPTIONS.map((option) => String(option.value)))
  const QHGY_FLORAL_SHOP_ID_SET = new Set(
    floralShopAllOptions.flatMap((group) => group.options).map((option) => String(option.value)),
  )

  migrateLegacyFmlRaceTaskPriority(config)
  migrateLegacyFloralShopCatalog(config)

  // 旧配置默认继续领取平台奖励，保存/导入时保留用户明确关闭的设置。
  config.basic.benefit.platformRwd = config.basic.benefit.platformRwd !== false

  // 只接受显式布尔开启，旧账号缺字段保持关闭。
  config.basic.bag = { openMaterials: asRecord(config.basic.bag)?.openMaterials === true }

  // 沿用feedCat路径及旧开关；新指引/已读记录默认开启，明确false保存并可分享。
  const pet = config.basic.feedCat
  for (const key of ['autoGuide', 'autoReadLog'] as const) {
    pet[key] = typeof pet[key] === 'boolean' ? pet[key] : true
  }
  for (const key of ['enabled', 'autoRecall', 'autoBuyFood', 'autoFeed', 'autoStroke'] as const) {
    pet[key] = pet[key] === true
  }

  // VIP 商店功能已下线，清理服务端遗留字段，避免旧配置继续生效。
  delete (config.basic.shop as unknown as Record<string, unknown>).vipShop
  const floralShop = config.basic.shop.floralShop
  floralShop.claimTasks = !!floralShop.claimTasks
  floralShop.itemIds = normalizeAllowedNumberIds(floralShop.itemIds, QHGY_FLORAL_SHOP_ID_SET)
  floralShop.catalogVersion = QHGY_FLORAL_SHOP_CATALOG_VERSION

  const cultivate = config.plant.cultivate
  cultivate.cultivateQualityEnabled = cultivate.cultivateQualityEnabled === true
  // 空选择代表不开始新培育，不能套用其他多选默认补首项的逻辑。
  cultivate.cultivateQualities = normalizeAllowedNumberIds(
    cultivate.cultivateQualities,
    new Set(flowerQualityOptions.map((option) => String(option.value))),
  )
  cultivate.autoHarvestEnabled = cultivate.enabled && !!cultivate.autoHarvestEnabled
  cultivate.upgradeQualityEnabled = !!cultivate.upgradeQualityEnabled
  cultivate.upgradeQualities = normalizeFlowerQualities(cultivate.upgradeQualities)

  const flower = config.plant.flower
  flower.autoBuyWater = flower.autoBuyWater === true
  flower.buyWaterPreferVoucher = flower.buyWaterPreferVoucher === undefined || flower.buyWaterPreferVoucher === true
  flower.buyWaterWithDiamond = flower.buyWaterWithDiamond === true
  for (const key of ['buyWaterDiamondReserve', 'buyWaterBelow'] as const) {
    const value = Number(flower[key])
    flower[key] = flower[key] != null && (flower[key] as unknown) !== '' && Number.isFinite(value)
      ? Math.min(9999999, Math.max(0, Math.floor(value))) : (key === 'buyWaterDiamondReserve' ? 500 : 0)
  }
  flower.delayedHarvestEnabled = flower.delayedHarvestEnabled === true
  flower.delayedHarvestStopAt500FriendCoin = flower.delayedHarvestStopAt500FriendCoin === true
  const flowerDelayedMinutes = Number(flower.delayedHarvestMinutes)
  flower.delayedHarvestMinutes = Number.isFinite(flowerDelayedMinutes)
    ? Math.min(999, Math.max(1, Math.floor(flowerDelayedMinutes)))
    : 10
  flower.speedUpTicketScenes = normalizeSpeedUpTicketScenes(flower.speedUpTicketScenes)
  flower.speedUpTicketMode = normalizeSpeedUpTicketMode(flower.speedUpTicketMode)
  flower.speedUpTicketMinMinutes = normalizeSpeedUpTicketNumber(
    flower.speedUpTicketMinMinutes,
    33,
    99,
  )
  flower.speedUpTicketReserve = normalizeSpeedUpTicketNumber(
    flower.speedUpTicketReserve,
    0,
    99999,
  )
  flower.qualities = normalizeFlowerQualities(flower.qualities)
  flower.specificFlowerIds = normalizeAllowedMultiSelect(
    flower.specificFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  const normalizePlantExcludeIds = (value: unknown): Array<number | string> =>
    normalizeAllowedStringIds(value, QHGY_FLOWER_ID_SET)
  const legacyPlantExcludeFlowerIds = normalizePlantExcludeIds(flower.plantExcludeFlowerIds)
  flower.qualityExcludeFlowerIds = normalizePlantExcludeIds(flower.qualityExcludeFlowerIds)
  flower.countExcludeFlowerIds = normalizePlantExcludeIds(flower.countExcludeFlowerIds)
  flower.lowStockExcludeFlowerIds = normalizePlantExcludeIds(flower.lowStockExcludeFlowerIds)
  flower.qualityExcludeEnabled = !!flower.qualityExcludeEnabled
  flower.countExcludeEnabled = !!flower.countExcludeEnabled
  flower.lowStockExcludeEnabled = !!flower.lowStockExcludeEnabled
  if (!flower.plantExcludeMigrated && legacyPlantExcludeFlowerIds.length > 0) {
    flower.qualityExcludeEnabled = true
    flower.countExcludeEnabled = true
    flower.lowStockExcludeEnabled = true
    flower.qualityExcludeFlowerIds = [...legacyPlantExcludeFlowerIds]
    flower.countExcludeFlowerIds = [...legacyPlantExcludeFlowerIds]
    flower.lowStockExcludeFlowerIds = [...legacyPlantExcludeFlowerIds]
  }
  flower.plantExcludeMigrated = true
  flower.flowerCount = ensureSingleSelectValue(flower.flowerCount, flowerCountOptions)
  flower.landGroupSize = ensureSingleSelectValue(flower.landGroupSize, landGroupSizeOptions)
  if (flower.groupWaterEnabled === undefined && (flower as { groupWater?: boolean }).groupWater !== undefined) {
    flower.groupWaterEnabled = !!(flower as { groupWater?: boolean }).groupWater
    delete (flower as { groupWater?: boolean }).groupWater
  }
  flower.plantingMode = ensureSingleSelectValue(flower.plantingMode, plantingModeOptions)
  const activeExcludeConfig = {
    quality: {
      enabled: flower.qualityExcludeEnabled,
      ids: flower.qualityExcludeFlowerIds,
    },
    count: {
      enabled: flower.countExcludeEnabled,
      ids: flower.countExcludeFlowerIds,
    },
    lowStock: {
      enabled: flower.lowStockExcludeEnabled,
      ids: flower.lowStockExcludeFlowerIds,
    },
  }[flower.plantingMode]
  flower.plantExcludeFlowerIds = activeExcludeConfig?.enabled ? [...activeExcludeConfig.ids] : []
  flower.taskPriorityConfig['公会竞赛'] = normalizeGuildRaceTaskPriority(
    flower.taskPriorityConfig['公会竞赛'],
  )
  flower.lowStockThreshold = normalizeThreshold(flower.lowStockThreshold)
  flower.lowStockPriority = flower.lowStockPriority === 'closest' ? 'closest' : 'lowest'
  flower.lowStockAvoidElves = flower.lowStockAvoidElves === true
  if (!Array.isArray(flower.freeStyleList) || flower.freeStyleList.length === 0) {
    flower.freeStyleList = [{ name: DEFAULT_FREE_STYLE_TEMPLATE, lands: {} }]
  }
  flower.freeStyleList = flower.freeStyleList
    .slice(0, MAX_FREE_STYLE_TEMPLATES)
    .map((item, index) => ({
      name: String(item?.name || FIXED_FREE_STYLE_TEMPLATE_NAMES[index]),
      lands: normalizeFreeStyleLands(item?.lands, QHGY_FLOWER_ID_SET),
    }))
  while (flower.freeStyleList.length < MAX_FREE_STYLE_TEMPLATES) {
    const index = flower.freeStyleList.length
    flower.freeStyleList.push({
      name: FIXED_FREE_STYLE_TEMPLATE_NAMES[index],
      lands: {},
    })
  }
  const currentTemplate = flower.freeStyleTemplate || flower.freeStyleList[0]?.name
  const matchedTemplate = flower.freeStyleList.find((item) => item.name === currentTemplate)
  flower.freeStyleTemplate = matchedTemplate?.name || flower.freeStyleList[0].name

  // 与脚本ConfigMgr保持一致；旧账号缺节点默认关闭，隐藏子项保留。
  const rawFriend = config.plant.friend
  const friend = rawFriend && typeof rawFriend === 'object' && !Array.isArray(rawFriend) ? rawFriend : {} as Partial<GameConfig['plant']['friend']>
  const friendLimit = (value: unknown) => {
    const numberValue = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN
    return Number.isFinite(numberValue) ? Math.max(0, Math.min(999, Math.floor(numberValue))) : 0
  }
  config.plant.friend = {
    enabled: friend.enabled === true,
    rejectOnStart: friend.rejectOnStart === true,
    maxFriends: friendLimit(friend.maxFriends),
    deleteAfterMinutes: friendLimit(friend.deleteAfterMinutes),
    deleteOfflineDays: friendLimit(friend.deleteOfflineDays),
  }

  const friendSteal = config.plant.friendSteal
  friendSteal.stealQualities = normalizeFlowerQualities(friendSteal.stealQualities)
  friendSteal.stealFlowerIds = normalizeAllowedMultiSelect(
    friendSteal.stealFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  friendSteal.excludeFlowerIds = normalizeAllowedMultiSelect(
    friendSteal.excludeFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  const rawSpecifiedFriendNames = Array.isArray(friendSteal.specifiedFriendNames)
    ? friendSteal.specifiedFriendNames
    : String(friendSteal.specifiedFriendNames || '').split(/[,，]/)
  friendSteal.specifiedFriendNames = rawSpecifiedFriendNames
    .flatMap((name: unknown) => String(name || '').split(/[,，]/))
    .map((name: string) => name.trim().replace(/[。．]/g, '.'))
    .filter(Boolean)
  friendSteal.excludeFriendsEnabled = !!friendSteal.excludeFriendsEnabled
  const rawExcludedFriendNames = Array.isArray(friendSteal.excludedFriendNames)
    ? friendSteal.excludedFriendNames
    : String(friendSteal.excludedFriendNames || '').split(/[,，]/)
  friendSteal.excludedFriendNames = rawExcludedFriendNames
    .flatMap((name: unknown) => String(name || '').split(/[,，]/))
    .map((name: string) => name.trim().replace(/[。．]/g, '.'))
    .filter(Boolean)
  friendSteal.specifiedElvesIds = normalizeAllowedMultiSelect(
    friendSteal.specifiedElvesIds,
    elfOptions,
    QHGY_ELF_ID_SET,
  )
  friendSteal.stealMode = ensureSingleSelectValue(friendSteal.stealMode, stealModeOptions)
  const buyStealCount = Number(friendSteal.buyStealCount)
  friendSteal.buyStealCount = Number.isFinite(buyStealCount)
    ? Math.min(99, Math.max(1, Math.floor(buyStealCount)))
    : 10
  const friendCoinReserve = Number(friendSteal.friendCoinReserve)
  friendSteal.friendCoinReserve = Number.isFinite(friendCoinReserve)
    ? Math.min(9999, Math.max(0, Math.floor(friendCoinReserve)))
    : 0

  // 时间格式校验（HH:mm），格式不合法则恢复默认
  const HHmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/
  if (!HHmmRegex.test(friendSteal.noStealStart as string)) friendSteal.noStealStart = '01:00'
  if (!HHmmRegex.test(friendSteal.noStealEnd as string))   friendSteal.noStealEnd   = '07:00'

  config.plant.elves.selectedElvesIds = normalizeSelectedElvesIds(config.plant.elves.selectedElvesIds)
  config.plant.elves.clearBeforePlant = config.plant.elves.clearBeforePlant !== false
  const rawElvesStartTime: unknown = config.plant.elves.plantStartTime
  const elvesStartMatch = typeof rawElvesStartTime === 'string'
    ? /^(\d{1,2}):(\d{2})$/.exec(rawElvesStartTime.trim())
    : null
  if (elvesStartMatch && Number(elvesStartMatch[1]) < 24 && Number(elvesStartMatch[2]) < 60) {
    config.plant.elves.plantStartTime = `${String(Number(elvesStartMatch[1])).padStart(2, '0')}:${String(Number(elvesStartMatch[2])).padStart(2, '0')}`
  } else {
    config.plant.elves.plantStartTime = '00:00'
  }
  config.plant.elves.delayedHarvestStopAt500FriendCoin = config.plant.elves.delayedHarvestStopAt500FriendCoin === true
  const rawElvesDelayedInput: unknown = config.plant.elves.delayedHarvestMinutes
  const delayedHarvestMinutes = typeof rawElvesDelayedInput === 'number'
    || (typeof rawElvesDelayedInput === 'string' && rawElvesDelayedInput.trim() !== '')
    ? Number(rawElvesDelayedInput)
    : NaN
  config.plant.elves.delayedHarvestMinutes = Number.isFinite(delayedHarvestMinutes)
    ? Math.min(999, Math.max(1, Math.floor(delayedHarvestMinutes)))
    : 10
  config.plant.elves.helpFrdMode = 'limit3'

  config.plant.artSell.artSellMode = ensureSingleSelectValue(
    config.plant.artSell.artSellMode ||
      (config.plant.artSell.specifiedArtsFull?.length ? 'full' : 'vase'),
    artSellModeOptions,
  )
  config.plant.artSell.specifiedArts = normalizeArtOptionValues(
    config.plant.artSell.specifiedArts,
    flowerArtOptions.filter((option) => QHGY_VASE_ID_SET.has(String(option.value))),
  )
  config.plant.artSell.specifiedArtsFull = normalizeArtOptionValues(
    config.plant.artSell.specifiedArtsFull,
    QHGY_ART_OPTIONS.filter((option) => QHGY_ART_ID_SET.has(String(option.value))),
  )
  config.plant.artSell.artFirstMake = !!config.plant.artSell.artFirstMake
  config.plant.artSell.stockFirst = config.plant.artSell.stockFirst === true
  // 旧账号缺失字段时沿用自动补做，必须保留用户显式关闭。
  config.plant.artSell.makeWhenInsufficient = config.plant.artSell.makeWhenInsufficient !== false

  migrateMarketFriendFilters(config)
  const market = config.plant.market
  market.buyFriendEnabled = market.buyFriendEnabled === true
  market.excludeFriendEnabled = !market.buyFriendEnabled && market.excludeFriendEnabled === true
  market.putMode = ensureSingleSelectValue(market.putMode, putModeOptions)
  market.priceIndex = ensureSingleSelectValue(market.priceIndex, priceIndexOptions)
  market.buyMode = ensureSingleSelectValue(market.buyMode, buyModeOptions)
  market.specificFlowerIds = normalizeAllowedMultiSelect(
    market.specificFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  market.buySpecificFlowerIds = normalizeAllowedMultiSelect(
    market.buySpecificFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  market.buyQualities = normalizeFlowerQualities(market.buyQualities)
  market.excludeFlowerIds = normalizeAllowedStringIds(
    market.excludeFlowerIds,
    QHGY_FLOWER_ID_SET,
  )
  const rawBuyFriendNames = Array.isArray(market.buyFriendNames)
    ? market.buyFriendNames
    : String(market.buyFriendNames || '').split(/[,，]/)
  market.buyFriendNames = [...new Set(rawBuyFriendNames
    .flatMap((name: unknown) => String(name || '').split(/[,，]/))
    .map((name: string) => name.trim().replace(/[。．]/g, '.'))
    .filter(Boolean))]

  config.order.resident.qualities = normalizeFlowerQualities(
    config.order.resident.qualities,
  )
  config.order.resident.timedEnabled = !!config.order.resident.timedEnabled
  config.order.resident.startTime = normalizeTimeHM(config.order.resident.startTime, 0, 0)
  config.order.resident.endTime = normalizeTimeHM(config.order.resident.endTime, 0, 0)
  config.order.customer.floralCoinEnabled = !!config.order.customer.floralCoinEnabled
  config.order.customer.floralCoinTimedEnabled = config.order.customer.floralCoinTimedEnabled === true
  config.order.customer.floralCoinStartTime = normalizeTimeHM(
    config.order.customer.floralCoinStartTime,
    0,
    0,
  )
  config.order.customer.floralCoinEndTime = normalizeTimeHM(
    config.order.customer.floralCoinEndTime,
    9,
    0,
  )
  config.order.customer.rejectPlantable = config.order.customer.rejectPlantable === true
  config.order.customer.keepGoldTicketOrder = config.order.customer.keepGoldTicketOrder === true
  config.order.customer.rejectUnmakeableGoldTicketOrder = config.order.customer.rejectUnmakeableGoldTicketOrder === true
  const floralCoinCount = Number(config.order.customer.floralCoinCount)
  config.order.customer.floralCoinCount = ([1, 2, 3].includes(floralCoinCount)
    ? floralCoinCount
    : 2) as 1 | 2 | 3
  config.order.palace.qualities = normalizeFlowerQualities(
    config.order.palace.qualities,
  )
  config.order.palace.diamondRefresh = !!config.order.palace.diamondRefresh
  config.order.palace.ignoreQuality = config.order.palace.diamondRefresh
    ? false
    : !!config.order.palace.ignoreQuality
  config.order.team.qualities = normalizeFlowerQualities(config.order.team.qualities)
  config.order.team.excludeFlowerIds = normalizeAllowedStringIds(
    config.order.team.excludeFlowerIds,
    QHGY_FLOWER_ID_SET,
  )
  config.order.team.reserveStock = normalizeDiamondUpgradeReserve(config.order.team.reserveStock)

  const redBag = asRecord(config.union.redBag)
  config.union.fmlShop = normalizeFmlShop(config.union.fmlShop)
  config.union.redBag = { enabled: redBag?.enabled === true }
  const land = config.union.land
  land.plantMode = ensureSingleSelectValue(land.plantMode, unionLandPlantModeOptions)
  land.qualityStrategy = land.qualityStrategy === 'lowStock' ? 'lowStock' : 'level'
  land.qualityLowStockThreshold = normalizeUnionLandQualityLowStockThreshold(land.qualityLowStockThreshold)
  land.lowStockThreshold = normalizeUnionLandLowStockThreshold(land.lowStockThreshold)
  land.lowStockPlantAllSame = land.lowStockPlantAllSame === true
  land.lowStockWaitHarvest = land.lowStockWaitHarvest === true && !land.lowStockPlantAllSame
  land.lowStockWaitMinutes = normalizeUnionLandWaitMinutes(land.lowStockWaitMinutes)
  land.lowStockSpecificEnabled = land.lowStockSpecificEnabled === true
  land.lowStockSpecificFlowerIds = normalizeAllowedStringIds(land.lowStockSpecificFlowerIds, QHGY_FLOWER_ID_SET)
  land.excludeEnabled = land.excludeEnabled === true && !land.lowStockSpecificEnabled
  land.excludeFlowerIds = normalizeAllowedStringIds(land.excludeFlowerIds, QHGY_FLOWER_ID_SET)
  land.flowers = normalizeFlowerQualities(land.flowers)
  land.specificFlowerIds = normalizeAllowedMultiSelect(
    land.specificFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )

  const unionFlower = config.union.flower
  unionFlower.shareMode = ensureSingleSelectValue(unionFlower.shareMode, qualitySpecificModeOptions)
  unionFlower.takeMode = ensureSingleSelectValue(unionFlower.takeMode, qualitySpecificModeOptions)
  unionFlower.shareQualities = normalizeFlowerQualities(unionFlower.shareQualities)
  unionFlower.shareFlowerIds = normalizeAllowedMultiSelect(
    unionFlower.shareFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )
  unionFlower.takeQualities = normalizeFlowerQualities(unionFlower.takeQualities)
  unionFlower.takeFlowerIds = normalizeAllowedMultiSelect(
    unionFlower.takeFlowerIds,
    QHGY_FLOWER_OPTIONS,
    QHGY_FLOWER_ID_SET,
  )

  config.activity.fishFun.speed = ensureSingleSelectValue(
    config.activity.fishFun.speed,
    fishFunSpeedOptions,
  )
  const actElim = config.activity.actElim
  actElim.enabled = actElim.enabled === true
  actElim.autoClaimEnergy = actElim.autoClaimEnergy === true
  // 即使旧配置/导入带true也强制关闭；只允许选择自然计分的分数策略。
  actElim.customScoreEnabled = false
  actElim.scoreMode = actElim.scoreMode === 'normal' ? 'normal' : 'extreme'
  // 保留真实倍率，不把 5/10/25/100 当成 model 档位；关闭总开关时保留子项选择。
  actElim.speed = ensureSingleSelectValue(
    Number(actElim.speed),
    actElimSpeedOptions,
  )
  // 任务/分数模式仍由脚本初始化；旧自定义计分与内部调优字段不得随保存重新带回。
  const legacyActElim = actElim as typeof actElim & {
    mode?: unknown
    customScoreStrategy?: unknown
    customScoreMin?: unknown
    customScoreMax?: unknown
    simpleMode?: unknown
    maxScorePerMove?: unknown
  }
  delete legacyActElim.mode
  delete legacyActElim.customScoreStrategy
  delete legacyActElim.customScoreMin
  delete legacyActElim.customScoreMax
  delete legacyActElim.simpleMode
  delete legacyActElim.maxScorePerMove
  config.activity.actDessert.speed = ensureSingleSelectValue(
    config.activity.actDessert.speed,
    actDessertSpeedOptions,
  )
  config.activity.actDessert.openBox = !!config.activity.actDessert.openBox
  config.activity.actMerge2.speed = ensureSingleSelectValue(
    config.activity.actMerge2.speed,
    actMerge2SpeedOptions,
  )
  config.activity.actSpool.speed = ensureSingleSelectValue(
    config.activity.actSpool.speed,
    actSpoolSpeedOptions,
  )

  const fmlRace = config.union.fmlRace
  delete (fmlRace as unknown as Record<string, unknown>).giveuplowscoretask
  for (const key of [
    'minTaskScore', 'minUpgradeTaskScore', 'onlyUpgradeTask', 'othersUpgradeTaskMode',
    'excludeOthersUpgradeTask', 'onlySpecifiedUpgradeTask', 'acceptQualifiedNormalTask',
  ]) {
    delete (fmlRace as unknown as Record<string, unknown>)[key]
  }
  fmlRace.acceptRules = normalizeFmlRaceAcceptRules(fmlRace.acceptRules)
  fmlRace.autoBuyTaskCount = fmlRace.autoBuyTaskCount === true
  const rawBuyTaskLimit: unknown = fmlRace.buyTaskLimit
  const parsedBuyTaskLimit = typeof rawBuyTaskLimit === 'number'
    || (typeof rawBuyTaskLimit === 'string' && rawBuyTaskLimit.trim() !== '')
    ? Number(rawBuyTaskLimit) : NaN
  fmlRace.buyTaskLimit = Number.isFinite(parsedBuyTaskLimit)
    ? Math.min(1000, Math.max(0, Math.floor(parsedBuyTaskLimit))) : 0
  const rawBuyTaskReserve: unknown = fmlRace.buyTaskDiamondReserve
  const parsedBuyTaskReserve = typeof rawBuyTaskReserve === 'number'
    || (typeof rawBuyTaskReserve === 'string' && rawBuyTaskReserve.trim() !== '')
    ? Number(rawBuyTaskReserve) : NaN
  fmlRace.buyTaskDiamondReserve = Number.isFinite(parsedBuyTaskReserve)
    ? Math.min(1000000000, Math.max(0, Math.floor(parsedBuyTaskReserve))) : 0
  fmlRace.preSpeedUpTicketInTask = fmlRace.preSpeedUpTicketInTask === true
  fmlRace.completeTakenTask = fmlRace.completeTakenTask === true
  fmlRace.avoidProgressTask = !!fmlRace.avoidProgressTask
  fmlRace.keepProgressTask = fmlRace.keepProgressTask === true
  fmlRace.specifiedUpgradePlayers = normalizePlayerNames(fmlRace.specifiedUpgradePlayers)
  fmlRace.taskTypePriority = normalizeFmlRaceTaskTypePriority(fmlRace.taskTypePriority, platform)
  fmlRace.harvestTaskFlowerFilterEnabled = !!fmlRace.harvestTaskFlowerFilterEnabled
  fmlRace.harvestTaskFlowerIds = normalizeAllowedStringIds(
    fmlRace.harvestTaskFlowerIds,
    QHGY_FLOWER_ID_SET,
  )
  fmlRace.deleteUnclaimedTask = !!fmlRace.deleteUnclaimedTask
  fmlRace.deleteUnclaimedMinutes = normalizeDeleteUnclaimedMinutes(
    fmlRace.deleteUnclaimedMinutes,
  )
  fmlRace.deleteSpecifiedFlowerTask = fmlRace.deleteSpecifiedFlowerTask === true
  fmlRace.deleteSpecifiedFlowerIds = normalizeAllowedStringIds(
    fmlRace.deleteSpecifiedFlowerIds,
    QHGY_FLOWER_ID_SET,
  )
  fmlRace.smallAccountExclusiveEnabled =
    fmlRace.smallAccountExclusiveEnabled === undefined
      ? !!fmlRace.onlyDiamondUpgradeTask
      : !!fmlRace.smallAccountExclusiveEnabled
  fmlRace.onlyDiamondUpgradeTask = !!fmlRace.onlyDiamondUpgradeTask
  fmlRace.diamondRefreshTask = !!fmlRace.diamondRefreshTask
  if (!fmlRace.smallAccountExclusiveEnabled) {
    fmlRace.onlyDiamondUpgradeTask = false
    fmlRace.diamondRefreshTask = false
  }
  const rawDiamondRefreshType =
    typeof fmlRace.diamondRefreshType === 'number' || typeof fmlRace.diamondRefreshType === 'string'
      ? Number(fmlRace.diamondRefreshType)
      : undefined
  fmlRace.diamondRefreshType = ensureSingleSelectValue(
    rawDiamondRefreshType,
    fmlRaceDiamondRefreshTypeOptions,
  ) as 1 | 2 | 3
  fmlRace.diamondRefreshBelowScore = Math.min(
    99,
    Math.max(1, Math.floor(Number(fmlRace.diamondRefreshBelowScore) || 14)),
  )
  fmlRace.diamondRefreshTargetScore = Math.min(
    99,
    Math.max(1, Math.floor(Number(fmlRace.diamondRefreshTargetScore) || 24)),
  )
  fmlRace.minDiamondUpgradeScore = Math.min(
    99,
    Math.max(1, Math.floor(Number(fmlRace.minDiamondUpgradeScore) || 24)),
  )
  fmlRace.harvestUpgradeRefine = !!fmlRace.harvestUpgradeRefine
  fmlRace.harvestUpgradeFlowerIds = normalizeAllowedStringIds(
    fmlRace.harvestUpgradeFlowerIds,
    QHGY_FLOWER_ID_SET,
  )
  fmlRace.diamondUpgradeReserve = normalizeDiamondUpgradeReserve(
    fmlRace.diamondUpgradeReserve,
  )
  config.activity.fmlRace.enabled = !!config.activity.fmlRace.enabled
  const actCardCollect = asRecord(config.activity.actCardCollect)
  config.activity.actCardCollect = {
    ...config.activity.actCardCollect,
    enabledOpenCardPack: actCardCollect?.enabledOpenCardPack === true,
    enabledJadeGift: actCardCollect?.enabledJadeGift === true,
    enabledCuttingFruit: actCardCollect?.enabledCuttingFruit === true,
    enabledFruitCake: actCardCollect?.enabledFruitCake === true,
  }
  const winterLegend = asRecord(config.activity.winterLegend)
  config.activity.winterLegend = {
    signEnabled: winterLegend?.signEnabled === true,
    taskRewardEnabled: winterLegend?.taskRewardEnabled === true,
    openSockEnabled: winterLegend?.openSockEnabled === true,
    buyGiftEnabled: winterLegend?.buyGiftEnabled === true,
    starDrawEnabled: winterLegend?.starDrawEnabled === true,
  }
  const sweetOrchard = asRecord(config.activity.sweetOrchard)
  config.activity.sweetOrchard = {
    pickEnabled: sweetOrchard?.pickEnabled === true,
    rewardEnabled: sweetOrchard?.rewardEnabled === true,
  }
  const redPacketRain = asRecord(config.activity.redPacketRain)
  config.activity.redPacketRain = {
    enabled: redPacketRain?.enabled === true,
    shareEnabled: redPacketRain?.shareEnabled === true,
  }
  const goodLuckCall = asRecord(config.activity.goodLuckCall)
  const rawGoodLuckClearMin = goodLuckCall?.shopClearBeforeEndMinutes
  const goodLuckClearMin = (typeof rawGoodLuckClearMin === 'number' || typeof rawGoodLuckClearMin === 'string' && rawGoodLuckClearMin.trim())
    ? Number(rawGoodLuckClearMin) : NaN
  const GOOD_LUCK_CALL_SHOP_WHITELIST = [
    33996, 32143, 32142, 31095, 5316, 13050, 12028, 15015,
    4001210, 4001211, 4001212, 4001213, 4001214, 4001215, 4001217,
    1, 1101, 1010, 5, 1017, 1004, 2,
  ]
  config.activity.goodLuckCall = {
    playEnabled: goodLuckCall?.playEnabled === true,
    signEnabled: goodLuckCall?.signEnabled === true,
    boxRewardEnabled: goodLuckCall?.boxRewardEnabled === true,
    shopEnabled: goodLuckCall?.shopEnabled === true,
    shopItemIds: Array.isArray(goodLuckCall?.shopItemIds) ? [...new Set(goodLuckCall.shopItemIds
      .filter((value: unknown) => typeof value === 'number' || typeof value === 'string' && value.trim())
      .map(Number).filter((id: number) => GOOD_LUCK_CALL_SHOP_WHITELIST.includes(id)))] : [],
    shopClearBeforeEndMinutes: Number.isFinite(goodLuckClearMin) ? Math.min(1440, Math.max(0, Math.floor(goodLuckClearMin))) : 30,
  }
  const actMonopoly = asRecord(config.activity.actMonopoly)
  const rawMonopolyRainbow = actMonopoly?.rainbowTargetTypes === undefined ? [6, 9, 7, 5, 4, 8, 3] : actMonopoly.rainbowTargetTypes
  const rawSilverReserve = actMonopoly?.silverBoxJadeReserve
  const silverReserve = (typeof rawSilverReserve === 'number' || typeof rawSilverReserve === 'string' && rawSilverReserve.trim())
    ? Number(rawSilverReserve) : NaN
  const rawMonopolyClearMin = actMonopoly?.shopClearBeforeEndMinutes
  const monopolyClearMin = (typeof rawMonopolyClearMin === 'number' || typeof rawMonopolyClearMin === 'string' && rawMonopolyClearMin.trim())
    ? Number(rawMonopolyClearMin) : NaN
  config.activity.actMonopoly = {
    signEnabled: actMonopoly?.signEnabled === true,
    taskRewardEnabled: actMonopoly?.taskRewardEnabled === true,
    friendHelpEnabled: actMonopoly?.friendHelpEnabled === true,
    diceEnabled: actMonopoly?.diceEnabled === true,
    rainbowDiceEnabled: actMonopoly?.rainbowDiceEnabled === true,
    rainbowTargetTypes: Array.isArray(rawMonopolyRainbow) ? [...new Set(rawMonopolyRainbow
      .filter((value: unknown) => typeof value === 'number' || typeof value === 'string' && value.trim())
      .map(Number).filter((type: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].includes(type)))] : [],
    donateEnabled: actMonopoly?.donateEnabled === true,
    roundRewardEnabled: actMonopoly?.roundRewardEnabled === true,
    fundRewardEnabled: actMonopoly?.fundRewardEnabled === true,
    openGoldBoxEnabled: actMonopoly?.openGoldBoxEnabled === true,
    openSilverBoxEnabled: actMonopoly?.openSilverBoxEnabled === true,
    silverBoxJadeReserve: Number.isFinite(silverReserve) ? Math.min(9999999, Math.max(0, Math.floor(silverReserve))) : 0,
    shopEnabled: actMonopoly?.shopEnabled === true,
    shopItemIds: Array.isArray(actMonopoly?.shopItemIds) ? [...new Set(actMonopoly.shopItemIds
      .filter((value: unknown) => typeof value === 'number' || typeof value === 'string' && value.trim())
      .map(Number).filter((id: number) => [5438, 1, 1101, 5, 1010, 1017, 1004, 2].includes(id)))] : [],
    shopClearBeforeEndMinutes: Number.isFinite(monopolyClearMin) ? Math.min(1440, Math.max(0, Math.floor(monopolyClearMin))) : 30,
  }
  const centenary = asRecord(config.activity.centenary)
  config.activity.centenary = {
    signEnabled: centenary?.signEnabled === true,
    taskRewardEnabled: centenary?.taskRewardEnabled === true,
    drawEnabled: centenary?.drawEnabled === true,
    rewardEnabled: centenary?.rewardEnabled === true,
    shopEnabled: centenary?.shopEnabled === true,
    shopItemIds: Array.isArray(centenary?.shopItemIds) ? [...new Set(centenary.shopItemIds
      .filter((value: unknown) => typeof value === 'number' || typeof value === 'string' && value.trim())
      .map(Number).filter((id: number) => [33107, 32186, 31134, 5321].includes(id)))] : [],
  }
  const hdReward = asRecord(config.activity.hdReward)
  config.activity.hdReward = {
    enabled: (hdReward?.enabled ?? true) === true,
    hd3013DrawEnabled: hdReward?.hd3013DrawEnabled === true,
    hd3013SignEnabled: hdReward?.hd3013SignEnabled === true,
    hd3013GiftEnabled: hdReward?.hd3013GiftEnabled === true,
    hd90TaskRewardEnabled: hdReward?.hd90TaskRewardEnabled === true,
    hd90DrawEnabled: hdReward?.hd90DrawEnabled === true,
    hd91SignEnabled: hdReward?.hd91SignEnabled === true,
    hd42SignEnabled: hdReward?.hd42SignEnabled === true,
    hd44TaskRewardEnabled: hdReward?.hd44TaskRewardEnabled === true,
    hd44GiftEnabled: hdReward?.hd44GiftEnabled === true,
    hd3010SignEnabled: hdReward?.hd3010SignEnabled === true,
    hd3009TaskRewardEnabled: hdReward?.hd3009TaskRewardEnabled === true,
    hd3009DrawEnabled: hdReward?.hd3009DrawEnabled === true,
    hd3009GiftEnabled: hdReward?.hd3009GiftEnabled === true,
    hd4812SignEnabled: hdReward?.hd4812SignEnabled === true,
    hd4811TaskRewardEnabled: hdReward?.hd4811TaskRewardEnabled === true,
    hd4811DrawEnabled: hdReward?.hd4811DrawEnabled === true,
    hd4811GiftEnabled: hdReward?.hd4811GiftEnabled === true,
    hd6009SignEnabled: hdReward?.hd6009SignEnabled === true,
    hd6008TaskRewardEnabled: hdReward?.hd6008TaskRewardEnabled === true,
    hd6008DrawEnabled: hdReward?.hd6008DrawEnabled === true,
    hd6008GiftEnabled: hdReward?.hd6008GiftEnabled === true,
    hd1002SignEnabled: hdReward?.hd1002SignEnabled === true,
    hd1002TaskRewardEnabled: hdReward?.hd1002TaskRewardEnabled === true,
    hd1002DrawEnabled: hdReward?.hd1002DrawEnabled === true,
    hd1002GiftEnabled: hdReward?.hd1002GiftEnabled === true,
    hd104TaskRewardEnabled: hdReward?.hd104TaskRewardEnabled === true,
    hd100SignEnabled: hdReward?.hd100SignEnabled === true,
    hd96FundRewardEnabled: hdReward?.hd96FundRewardEnabled === true,
  }
  const flowerCompete = asRecord(config.activity.flowerCompete)
  const rawSelectIndex = flowerCompete && Object.hasOwn(flowerCompete, 'selectIndex') ? flowerCompete.selectIndex : 0
  const selectIndex = (typeof rawSelectIndex === 'number' || typeof rawSelectIndex === 'string' && rawSelectIndex.trim())
    ? Number(rawSelectIndex) : NaN
  const validSelectFlower = [0, 1].includes(selectIndex)
  config.activity.flowerCompete = {
    autoSelect: flowerCompete?.autoSelect === true && validSelectFlower,
    selectIndex: validSelectFlower ? selectIndex : 0,
    autoLike: flowerCompete?.autoLike === true,
    autoClaimRewards: flowerCompete?.autoClaimRewards === true,
  }
  const imperialTribute = asRecord(config.activity.imperialTribute)
  const rawJadeReserve = imperialTribute?.jadeReserve
  const jadeReserve = (typeof rawJadeReserve === 'number' || typeof rawJadeReserve === 'string' && rawJadeReserve.trim())
    ? Number(rawJadeReserve) : NaN
  config.activity.imperialTribute = {
    taskRewardEnabled: imperialTribute?.taskRewardEnabled === true,
    tributeEnabled: imperialTribute?.tributeEnabled === true,
    goldTributeEnabled: imperialTribute?.goldTributeEnabled === true,
    adRefreshEnabled: imperialTribute?.adRefreshEnabled === undefined ? true : imperialTribute.adRefreshEnabled === true,
    adRefreshQualities: normalizeImperialRefreshQualities(imperialTribute?.adRefreshQualities, [5]),
    jadeRefreshEnabled: imperialTribute?.jadeRefreshEnabled === true,
    jadeRefreshQualities: normalizeImperialRefreshQualities(imperialTribute?.jadeRefreshQualities),
    jadeReserve: Number.isFinite(jadeReserve) ? Math.min(9999999, Math.max(0, Math.floor(jadeReserve))) : 0,
  }
  const cyclicStory = asRecord(config.activity.actCyclicStory)
  const game2048 = asRecord(config.activity.actGame2048)
  const game2048Multiple = typeof game2048?.maxMultiple === 'number'
    || typeof game2048?.maxMultiple === 'string' && game2048.maxMultiple.trim()
    ? Number(game2048.maxMultiple) : NaN
  config.activity.actGame2048 = {
    enabled: game2048?.enabled === true,
    autoClaimEnergy: game2048?.autoClaimEnergy === undefined ? true : game2048.autoClaimEnergy === true,
    maxMultiple: [1, 4, 8, 16].includes(game2048Multiple) ? game2048Multiple : 16,
    shop: normalizeActivityShop(game2048?.shop, 'actGame2048'),
  }
  const bfgq = asRecord(config.activity.actBfgq)
  const rawMultiple = bfgq?.maxMultiple
  const bfgqMultiple = (typeof rawMultiple === 'number' || typeof rawMultiple === 'string' && rawMultiple.trim())
    ? Number(rawMultiple) : NaN
  config.activity.actBfgq = {
    enabled: bfgq?.enabled === true,
    autoClaimReward: bfgq?.autoClaimReward == null ? true : bfgq.autoClaimReward === true,
    maxMultiple: [1, 5, 10, 25, 100].includes(bfgqMultiple) ? bfgqMultiple : 100,
    shop: normalizeActivityShop(bfgq?.shop, 'actBfgq'),
  }
  const rawStoryLimit = cyclicStory?.maxFinshCntPerBatch
  const storyLimit = (typeof rawStoryLimit === 'number' || typeof rawStoryLimit === 'string' && rawStoryLimit.trim())
    ? Number(rawStoryLimit) : NaN
  config.activity.actCyclicStory = {
    enabled: cyclicStory?.enabled === true,
    refreshEnabled: cyclicStory?.refreshEnabled === true,
    maxFinshCntPerBatch: Number.isFinite(storyLimit) ? Math.min(9999999, Math.max(0, Math.floor(storyLimit))) : 0,
    shop: normalizeActivityShop(cyclicStory?.shop, 'actCyclicStory'),
  }
  const flowerEmbroidery = asRecord(config.activity.flowerEmbroidery)
  const embroideryGuard = (value: unknown) => {
    const guard = asRecord(value)
    const range = Array.isArray(guard?.timeRanges) ? asRecord(guard.timeRanges[0]) : undefined
    const validTime = (v: unknown): v is string => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)
    return { enabled: guard?.enabled === true, timeRanges: [{
      start: validTime(range?.start) ? range.start : '00:00',
      end: validTime(range?.end) ? range.end : '21:00',
    }] }
  }
  config.activity.flowerEmbroidery = {
    enabled: flowerEmbroidery?.enabled === true,
    refreshEnabled: flowerEmbroidery?.refreshEnabled === true,
    unlockSlot: flowerEmbroidery?.unlockSlot === true,
    orderGuard: embroideryGuard(flowerEmbroidery?.orderGuard),
    customerOrderGuard: embroideryGuard(flowerEmbroidery?.customerOrderGuard),
    artSellGuard: embroideryGuard(flowerEmbroidery?.artSellGuard),
    shop: normalizeActivityShop(flowerEmbroidery?.shop, 'flowerEmbroidery'),
  }
  const silkEmbroidery = asRecord(config.activity.silkEmbroidery)
  config.activity.silkEmbroidery = {
    enabled: silkEmbroidery?.enabled === true,
    shop: normalizeActivityShop(silkEmbroidery?.shop, 'silkEmbroidery'),
  }
  normalizeCyclicNoteOrderGuard(config.activity.cyclicNote)
  const fruitCandy = asRecord(config.activity.fruitCandy)
  config.activity.fruitCandy = {
    enabled: fruitCandy?.enabled === true,
    shop: normalizeActivityShop(fruitCandy?.shop, 'fruitCandy'),
  }
}

function normalizeTimeHM(
  value: unknown,
  fallbackHour: number,
  fallbackMinute: number,
): string {
  const parts = String(value ?? '').split(':')
  let hour = Number(parts[0])
  let minute = Number(parts[1])
  if (!Number.isFinite(hour)) hour = fallbackHour
  if (!Number.isFinite(minute)) minute = fallbackMinute
  hour = Math.min(23, Math.max(0, Math.floor(hour)))
  minute = Math.min(59, Math.max(0, Math.floor(minute)))
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function normalizeCyclicNoteOrderGuard(
  cyclicNote: GameConfig['activity']['cyclicNote'],
): void {
  if (!cyclicNote.orderGuard) {
    cyclicNote.orderGuard = { enabled: false, timeRanges: [{ start: '00:00', end: '21:00' }] }
  }
  cyclicNote.orderGuard.enabled = !!cyclicNote.orderGuard.enabled
  if (
    !Array.isArray(cyclicNote.orderGuard.timeRanges) ||
    cyclicNote.orderGuard.timeRanges.length === 0
  ) {
    cyclicNote.orderGuard.timeRanges = [{ start: '00:00', end: '21:00' }]
  }
  const range = cyclicNote.orderGuard.timeRanges[0]
  cyclicNote.orderGuard.timeRanges[0] = {
    start: normalizeTimeHM(range.start, 0, 0),
    end: normalizeTimeHM(range.end, 21, 0),
  }
}
