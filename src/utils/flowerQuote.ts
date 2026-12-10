import type { MarketOrder } from './flowerMarket'

// 与 API 的 MAX_QUOTE_FLOWERS / MAX_GROUPS 对齐；整车数量是各果种组数之和。
export const MAX_QUOTE_FLOWERS = 5
// 只用于恢复旧版已发送的请求，不允许据此新建超过 5 种水果的购物车。
export const MAX_EXISTING_QUOTE_FLOWERS = 20
export const MAX_GROUPS_PER_FLOWER = 20

export type CatalogFlower = {
  flowerId: number
  flowerName: string
  sellerCount: number
  availableGroups: number
  minPricePerGroup: string
}
export type FlowerCatalog = { accountId: number; items: CatalogFlower[]; serverTime: number }
export type QuoteLine = {
  listingId: string
  sellerKey?: string
  sellerDisplayName: string
  serverId: number
  groups: number
  pricePerGroup: string
  totalCoins: string
}
export type FlowerQuote = {
  id: string
  requestId: string
  accountId: number
  status: string
  expiresAt: number
  serverTime: number
  version: number
  message?: string
  verification?: {
    sellerWaitMs?: number
    participants: {
      key: string
      label: string
      status: 'checking' | 'ready' | 'failed'
      message?: string
      flowers?: { flowerId: number; flowerName: string }[]
    }[]
  }
  requestedGroups: number
  matchedGroups: number
  totalCoins: string
  checkoutId?: string
  items: {
    flowerId: number
    flowerName: string
    requestedGroups: number
    matchedGroups: number
    lines: QuoteLine[]
  }[]
}

export type FlowerCheckout = {
  id: string
  status: string
  groups: number
  completedGroups: number
  totalCoins: string
  paidCoins: string
  refundCoins: string
  orders: MarketOrder[]
  deliveryMode?: 'buyer_concurrent' | 'seller_pipeline' | 'sequential'
  buyerConcurrency?: number
  activeBuyerOrderId?: string | null
  activeBuyerOrderIds?: string[]
}

// 只对同一次响应做展示分组；不改变订单顺序、确认参数或资金结算。
function sumSellerCoins(values: string[]) {
  if (values.some((value) => !/^\d+$/.test(value))) return '—'
  return values.reduce((sum, value) => sum + BigInt(value), 0n).toString()
}

export function groupQuoteSellers(quote: FlowerQuote | null) {
  type Line = QuoteLine & { flowerId: number; flowerName: string; key: string }
  const groups = new Map<
    string,
    { key: string; sellerDisplayName: string; serverId: number; lines: Line[] }
  >()
  for (const item of quote?.items ?? []) {
    for (const [index, line] of item.lines.entries()) {
      // 旧 API 没有分组键时按挂单分开，不能用脱敏昵称猜测角色。
      const key = line.sellerKey ? 'seller:' + line.sellerKey : 'listing:' + line.listingId
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          sellerDisplayName: line.sellerDisplayName,
          serverId: line.serverId,
          lines: [],
        })
      }
      groups.get(key)!.lines.push({
        ...line,
        flowerId: item.flowerId,
        flowerName: item.flowerName,
        key: item.flowerId + ':' + line.listingId + ':' + index,
      })
    }
  }
  return [...groups.values()].map((group) => ({
    ...group,
    groups: group.lines.reduce((sum, line) => sum + line.groups, 0),
    totalCoins: sumSellerCoins(group.lines.map((line) => line.totalCoins)),
  }))
}

export function groupCheckoutSellers(checkout: FlowerCheckout | null) {
  const groups = new Map<string, { key: string; number: number; orders: MarketOrder[] }>()
  for (const order of checkout?.orders ?? []) {
    const key =
      Number.isSafeInteger(order.sellerAccountId) && order.sellerAccountId > 0
        ? 'seller:' + order.sellerAccountId
        : 'order:' + order.id
    if (!groups.has(key)) groups.set(key, { key, number: groups.size + 1, orders: [] })
    groups.get(key)!.orders.push(order)
  }
  return [...groups.values()].map((group) => ({
    ...group,
    groups: group.orders.reduce((sum, order) => sum + order.groups, 0),
    completedGroups: group.orders.reduce((sum, order) => sum + order.completedGroups, 0),
    totalCoins: sumSellerCoins(group.orders.map((order) => order.totalCoins)),
    paidCoins: sumSellerCoins(group.orders.map((order) => order.paidCoins)),
    refundCoins: sumSellerCoins(group.orders.map((order) => order.refundCoins)),
  }))
}

export type SellerMarketSettings = {
  accountId: number
  enabled: boolean
  usePassword: boolean
  passwordMinPrice: number
  buyPutEnabled: boolean
  buyPutDailyLimit: number
  version: number
}

export type MarketClient = {
  get: (url: string, config?: any) => Promise<any>
  post: (url: string, data: any, config?: any) => Promise<any>
  put: (url: string, data: any, config?: any) => Promise<any>
  delete: (url: string, config?: any) => Promise<any>
}

export type FlowerSellGroup = {
  id: string
  accountId: number
  mode: 'fixed' | 'managed'
  pricePerGroup: string
  groupsPerFlower: number | null
  enabled: boolean
  version: number
  flowers: {
    flowerId: number
    flowerName: string
    pricePerGroup?: string
    availableGroups: number
    reservedGroups: number
    remainingGroups?: number
    status: string
    reason: string
    relistable?: boolean
  }[]
}

export type FlowerRelistResult = {
  accountId: number
  snapshotAt: number
  listedFlowers: number
  listedGroups: number
  results: { groupId: string; flowerId: number; flowerName: string; groups: number; reason: string }[]
}

export type QuotePriceReviewItem = {
  flowerId: number
  requestedGroups: number
  originalMinPrice: number
  currentMinPrice: number | null
  previousMaxPrice: number
  maxPricePerGroup: number
  matchedGroups: number
  tiers: { pricePerGroup: number; groups: number }[]
}
export type QuotePriceReview = { accountId: number; items: QuotePriceReviewItem[] }

/** 价格调整建议只授权当前精确购物车，不接受无关或过期响应。 */
export function parseQuotePriceReview(
  value: any,
  body: {
    accountId: number
    extraPricePerGroup: number
    items: {
      flowerId: number
      groups: number
      basePricePerGroup: number
      maxPricePerGroup?: number
    }[]
  },
): QuotePriceReview {
  const positive = (n: any, max = 100_000_000_000) =>
    Number.isSafeInteger(n) && n > 0 && n <= max
  if (
    !value ||
    value.accountId !== body.accountId ||
    !Array.isArray(value.items) ||
    value.items.length !== body.items.length ||
    value.items.length > MAX_QUOTE_FLOWERS
  ) {
    throw Error('价格明细异常，请查询原请求核对')
  }
  const seen = new Set<number>()
  const items = value.items.map((row: any) => {
    const original = body.items.find((item) => item.flowerId === row?.flowerId)
    if (
      !original ||
      seen.has(row.flowerId) ||
      row.requestedGroups !== original.groups ||
      row.originalMinPrice !== original.basePricePerGroup ||
      row.previousMaxPrice !==
        (original.maxPricePerGroup ?? original.basePricePerGroup + body.extraPricePerGroup) ||
      !positive(row.maxPricePerGroup) ||
      row.maxPricePerGroup < row.previousMaxPrice ||
      (row.currentMinPrice !== null && !positive(row.currentMinPrice, 50_000_000_000)) ||
      !Number.isSafeInteger(row.matchedGroups) ||
      row.matchedGroups < 0 ||
      row.matchedGroups > original.groups ||
      !Array.isArray(row.tiers) ||
      row.tiers.length > MAX_GROUPS_PER_FLOWER
    ) {
      throw Error('价格明细异常，请查询原请求核对')
    }
    let count = 0
    let last = 0
    const tiers = row.tiers.map((tier: any) => {
      if (
        !positive(tier?.pricePerGroup, 50_000_000_000) ||
        tier.pricePerGroup <= last ||
        tier.pricePerGroup > row.maxPricePerGroup ||
        row.currentMinPrice === null ||
        tier.pricePerGroup < row.currentMinPrice ||
        !positive(tier.groups, MAX_GROUPS_PER_FLOWER)
      ) {
        throw Error('价格明细异常，请查询原请求核对')
      }
      count += tier.groups
      last = tier.pricePerGroup
      return { pricePerGroup: tier.pricePerGroup, groups: tier.groups }
    })
    if (
      count !== row.matchedGroups ||
      row.maxPricePerGroup !==
        Math.max(row.previousMaxPrice, ...tiers.map((tier: any) => tier.pricePerGroup))
    ) {
      throw Error('价格明细异常，请查询原请求核对')
    }
    seen.add(row.flowerId)
    return {
      flowerId: row.flowerId,
      requestedGroups: row.requestedGroups,
      originalMinPrice: row.originalMinPrice,
      currentMinPrice: row.currentMinPrice,
      previousMaxPrice: row.previousMaxPrice,
      maxPricePerGroup: row.maxPricePerGroup,
      matchedGroups: row.matchedGroups,
      tiers,
    }
  })
  return { accountId: value.accountId, items }
}
