import metadata from '../data/fruit-market-metadata.json'
import { isAlipayPlatform } from '../pages/game-config/channelCatalog'

export const FRUIT_QUALITIES = [
  { value: 1, label: '绿品' },
  { value: 2, label: '蓝品' },
  { value: 3, label: '紫品' },
  { value: 4, label: '金品' },
  { value: 5, label: '红品' },
] as const

export const FRUIT_ORIGINS = [
  { value: 'cultivate', label: '基础培育' },
  { value: 'orchard', label: '百果园' },
  { value: 'nursery', label: '花间果圃' },
  { value: 'activity', label: '活动限定' },
  { value: 'shop', label: '商店/圣域' },
] as const

export type FruitOriginFilter = '' | (typeof FRUIT_ORIGINS)[number]['value']

export type FruitMetadata = {
  name: string
  zfbName?: string
  quality: number | null
  raceScore: number | null
  origins: readonly string[]
  sourceText: string
  marketPrice: readonly number[]
  icon: string | null
}

const fruits: Readonly<Record<string, FruitMetadata>> = metadata.fruits
const unknownFruit: FruitMetadata = {
  name: '',
  quality: null,
  raceScore: null,
  origins: [],
  sourceText: '',
  marketPrice: [],
  icon: null,
}

export const ALL_MARKET_FRUIT_IDS: readonly number[] = Object.keys(fruits)
  .map((id) => Number(id))
  .filter((id) => Number.isSafeInteger(id) && id > 0)
  .sort((a, b) => a - b)

export const FRUIT_RACE_SCORES = [
  ...new Set(
    Object.values(fruits)
      .map((row) => row.raceScore)
      .filter((score): score is number => score !== null),
  ),
].sort((a, b) => a - b)

export function fruitCatalogMetadata(id: number): FruitMetadata {
  return fruits[String(id)] ?? unknownFruit
}

/** 按单果最低市场金币价计算每组（默认 25 个）所需游戏金币。 */
export function fruitGoldPerGroup(id: number, groupSize = 25): number | null {
  const unit = fruitCatalogMetadata(id).marketPrice[0]
  const size = Number.isSafeInteger(groupSize) && groupSize > 0 ? groupSize : 25
  return typeof unit === 'number' && Number.isSafeInteger(unit) && unit > 0 ? unit * size : null
}

export function matchesFruitOrigin(id: number, origin: FruitOriginFilter): boolean {
  return !origin || fruitCatalogMetadata(id).origins.includes(origin)
}

export function fruitQualityLabel(quality: number | null): string {
  return FRUIT_QUALITIES.find((row) => row.value === quality)?.label ?? '品质待补充'
}

/** 按渠道返回权威水果名称（支付宝 platform===1 优先取 zfbName）。 */
export function fruitNameByChannel(id: number, platform?: unknown): string {
  const meta = fruitCatalogMetadata(id)
  if (isAlipayPlatform(platform) && meta.zfbName) return meta.zfbName
  return meta.name || `水果 #${id}`
}

/** 返回带编号的水果展示名，支持按渠道切换支付宝异名。 */
export function fruitLabelByChannel(
  id: number | undefined,
  platform?: unknown,
  fallbackName?: string,
): string {
  if (id == null || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) {
    return '水果 #未选择'
  }
  const numId = Number(id)
  const meta = fruitCatalogMetadata(numId)
  const channelName = isAlipayPlatform(platform) && meta.zfbName ? meta.zfbName : meta.name
  const cleanedFallback =
    fallbackName?.trim() && !/^(水果|花卉)\s*#\d+$/.test(fallbackName.trim())
      ? fallbackName.trim()
      : ''
  const resolved = channelName || cleanedFallback
  return resolved ? `${resolved} #${numId}` : `水果 #${numId}`
}

/** 通过本地静态白名单解析水果图标地址。 */
export function fruitIconUrl(id: number): string {
  const icon = fruitCatalogMetadata(id).icon
  return icon ? `${import.meta.env.BASE_URL}fruit-icons/${icon}` : ''
}
