export const MAX_FLOWERS_PER_PROFILE = 500
export const MAX_RULES_PER_PROFILE = 50

export type SellProfileFlowerItem = {
  flowerId: number
  flowerName: string
  pricePerGroup?: number
}

export type SellProfileRule = {
  id: string
  name: string
  pricePerGroup: number
  enabled: boolean
  accountIds?: number[]
  flowers: SellProfileFlowerItem[]
}

export function ruleScopesOverlap(a?: number[], b?: number[]): boolean {
  const aAll = !Array.isArray(a) || a.length === 0
  const bAll = !Array.isArray(b) || b.length === 0
  if (aAll || bAll) return true
  const bSet = new Set(b)
  return a.some((id) => bSet.has(id))
}

export type SellProfileSettings = {
  usePassword: boolean
  passwordMinPrice: number
  buyPutEnabled: boolean
  buyPutDailyLimit: number
}

export type SellProfile = {
  id: string
  name: string
  enabled: boolean
  autoBindAll: boolean
  rules: SellProfileRule[]
  settings: SellProfileSettings
  version: number
  flowerCount: number
  activeFlowerCount: number
  boundAccountIds: number[]
  updatedAt: string | null
}

export type SellProfileAccountSummary = {
  id: number
  label: string
  serverId: number
  platform: number
  matchPool: string
  online: boolean
  quotaExpired: boolean
  quotaUnderOneHour: boolean
  busyReason: string | null
  ready: boolean
  profileId: string | null
  accountEnabled: boolean
  appliedVersion: number
  syncStatus: 'synced' | 'pending' | 'blocked' | 'unbound' | 'pending_unbind' | string
  syncMessage: string | null
  manualGroupCount: number
  resources: {
    status: string
    remainingPuts: number | null
    boughtPutsToday: number | null
    putsToday: number | null
    freeShelves: number | null
    diamond: number | null
    friendCount: number | null
    friendLimit: number | null
    freeFriendSlots: number | null
  }
  matchedSellableGroups: number
  totalInventoryGroups: number
  hasInventorySnapshot: boolean
  cultivatedFlowerIds?: number[] | null
}

export type CultivationFilter = 'all' | 'cultivated' | 'uncultivated'

export function resolveCultivatedSet(
  accounts: SellProfileAccountSummary[],
  fallbackIds?: number[] | null,
): Set<number> | null {
  const set = new Set<number>()
  let ready = false
  for (const acc of accounts) {
    if (!Array.isArray(acc.cultivatedFlowerIds)) continue
    ready = true
    for (const id of acc.cultivatedFlowerIds) {
      if (Number.isSafeInteger(id) && id > 0 && id <= 999999) set.add(id)
    }
  }
  if (ready) return set
  if (Array.isArray(fallbackIds)) {
    for (const id of fallbackIds) {
      if (Number.isSafeInteger(id) && id > 0 && id <= 999999) set.add(id)
    }
    return set
  }
  return null
}

export type AggregatedInventoryFlower = {
  flowerId: number
  name: string
  count: number
  groups: number
  accountCount: number
}

export type SellProfileOverview = {
  serverTime: number
  profiles: SellProfile[]
  accounts: SellProfileAccountSummary[]
  totals: {
    totalAccounts: number
    onlineAccounts: number
    boundAccounts: number
    sellingAccounts: number
    totalRemainingPuts: number
    totalBoughtPutsToday: number
    totalSellableGroups: number
    totalInventoryGroups: number
  }
  cultivatedFlowerIds?: number[] | null
  aggregatedInventory: AggregatedInventoryFlower[]
}

export type SellProfileSyncResult = {
  total: number
  attempted: number
  synced: number
  pending: number
  blocked: number
  details: { accountId: number; status: string; message?: string }[]
}

export type FinalFlowerPriceRow = {
  rowKey: string
  flowerId: number
  flowerName: string
  pricePerGroup: number
  ruleId: string
  ruleIndex: number
  ruleName: string
  ruleEnabled: boolean
  ruleAccountIds?: number[]
}

export function resolveProfileFinalPrices(profile: SellProfile | null): FinalFlowerPriceRow[] {
  if (!profile) return []
  const rows: FinalFlowerPriceRow[] = []
  profile.rules.forEach((rule, idx) => {
    for (const f of rule.flowers) {
      rows.push({
        rowKey: `${rule.id}:${f.flowerId}`,
        flowerId: f.flowerId,
        flowerName: f.flowerName || `水果 #${f.flowerId}`,
        pricePerGroup: f.pricePerGroup ?? rule.pricePerGroup,
        ruleId: rule.id,
        ruleIndex: idx + 1,
        ruleName: rule.name || `规则 #${idx + 1}`,
        ruleEnabled: rule.enabled,
        ruleAccountIds: rule.accountIds?.length ? rule.accountIds : undefined,
      })
    }
  })
  return rows
}

export function rulePriceRangeText(rule: SellProfileRule): string {
  const prices = rule.flowers.map((f) => f.pricePerGroup ?? rule.pricePerGroup)
  if (!prices.length) return String(rule.pricePerGroup)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return min === max ? String(min) : `${min}–${max}`
}

/** 奇幻果园 5 平台短标：0 账密、1 支付宝、2 抖音、3 微信、4 手机验证码。 */
export function channelBadge(platform: number): { text: string; tone: string } {
  if (platform === 1) return { text: '支', tone: 'alipay' }
  if (platform === 2) return { text: '抖', tone: 'douyin' }
  if (platform === 3) return { text: '微', tone: 'official' }
  if (platform === 0) return { text: '密', tone: 'official' }
  if (platform === 4) return { text: '机', tone: 'channel' }
  return { text: '他', tone: 'other' }
}

export function syncSummaryText(
  sync: SellProfileSyncResult | null | undefined,
  actionLabel = '已保存',
): string {
  if (!sync) return `${actionLabel}。`
  if (sync.total === 0) {
    return `${actionLabel}（尚未绑定出售账号，请先在上方或出售配置中勾选共用账号）。`
  }
  const parts: string[] = []
  if (sync.synced > 0) parts.push(`${sync.synced} 个账号立即生效`)
  if (sync.pending > 0) parts.push(`${sync.pending} 个交割中账号将在结束后自动同步`)
  if (sync.blocked > 0) parts.push(`${sync.blocked} 个到期/不足1小时账号未上架`)
  if (!parts.length) return `${actionLabel}（${sync.total} 个绑定账号已是最新配置）。`
  return `${actionLabel}：${parts.join('，')}。`
}
