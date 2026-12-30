/** 奇幻果园平台与果市渠道分组定义（与服务端 QHGY_MARKET_CONTRACT 保持一致）。 */
export const GROUP_SIZE = 25
export const MIN_LISTING_UNIT_PRICE = 1
export const BUYER_MAX_CONCURRENT_ORDERS = 10

const MARKET_PLATFORMS = [
  { value: 0, label: '账号密码' },
  { value: 1, label: '支付宝' },
  { value: 2, label: '抖音' },
  { value: 3, label: '微信' },
  { value: 4, label: '手机验证码' },
] as const

/** 果市独立撮合池：支付宝独立撮合，其余渠道（微信/抖音/账号密码/手机验证码）互通撮合。 */
export const MARKET_CHANNELS = [
  { value: 0, label: '微信/抖音/账密/手机' },
  { value: 1, label: '支付宝' },
] as const

export function marketChannel(platform: number) {
  return platform === 1 ? 1 : 0
}

export function sameMarketChannel(a: number, b: number) {
  return (
    [a, b].every((p) => Number.isInteger(p) && p >= 0 && p <= 4) &&
    marketChannel(a) === marketChannel(b)
  )
}

export function marketPlatformName(platform: number) {
  return MARKET_PLATFORMS.find((c) => c.value === platform)?.label || '未知渠道'
}

export type MarketFlower = {
  id: number
  name: string
  count: number
  maxGroups: number
  quality: number
}

export type MarketInventory = {
  accountId: number
  snapshotAt: number
  serverTime?: number
  expiresAt?: number
  groupSize: number
  maxGroups: number
  flowers: MarketFlower[]
  cultivatedFlowerIds?: number[] | null
}

/** 果市和普通配置共用完整库存验证；有效期由服务器时钟与本次请求耗时计算。 */
export function validateFlowerInventory(
  data: MarketInventory,
  accountId: number,
  elapsedMs: number,
): number {
  if (
    !data ||
    data.accountId !== accountId ||
    !Array.isArray(data.flowers) ||
    !Number.isSafeInteger(data.snapshotAt) ||
    data.snapshotAt <= 0 ||
    data.flowers.some(
      (row) =>
        !row ||
        !Number.isSafeInteger(row.id) ||
        row.id <= 0 ||
        !Number.isSafeInteger(row.count) ||
        row.count < 0,
    ) ||
    new Set(data.flowers.map((row) => row.id)).size !== data.flowers.length
  ) {
    throw new Error('库存数据异常，请刷新重试。')
  }
  if (
    typeof data.serverTime !== 'number' ||
    !Number.isSafeInteger(data.serverTime) ||
    typeof data.expiresAt !== 'number' ||
    !Number.isSafeInteger(data.expiresAt)
  ) {
    throw new Error('库存服务待更新，暂时无法显示我的库存。')
  }
  const remaining = data.expiresAt - data.serverTime - elapsedMs
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || remaining <= 0) {
    throw new Error('库存快照已过期，请等待脚本同步后刷新库存。')
  }
  return remaining
}

// 只认脚本上报的完整培育分类；空数组是已知空，缺失/异常为未知。
export function marketCultivatedIds(
  inventory: MarketInventory | null | undefined,
): Set<number> | null {
  const ids = inventory?.cultivatedFlowerIds
  if (
    !Array.isArray(ids) ||
    !ids.every((id) => Number.isSafeInteger(id) && id > 0 && id <= 999999)
  ) {
    return null
  }
  const result = new Set(ids)
  return result.size === ids.length ? result : null
}

export type SellerMarketResources = {
  status: 'ready' | 'partial' | 'offline' | 'stale' | 'unsynced'
  message: string
  diamond: number | null
  gold?: number | null
  freeShelves: number | null
  friendCount: number | null
  friendLimit: number | null
  putsToday: number | null
  remainingPuts: number | null
  boughtPutsToday: number | null
  sellableGroups: number | null
  sellableGroupsHint: string
}

export type TradeEligibility = {
  accountId: number
  ready: boolean
  sampledAt: number | null
  serverTime?: number
  expiresAt?: number | null
  resources?: SellerMarketResources
  checks: { key: string; label: string; passed: boolean; message: string }[]
}

export type MarketSettings = {
  /** 果市页面入口可见性与准入开关；已进入页面保留本次准入，关闭不取消已有交易。 */
  marketEntryVisible: boolean
  /** 果贸钱包入口与操作总开关。 */
  walletEntryVisible: boolean
  /** 与 marketEntryVisible 一起决定新进入/刷新页面能否开始选购与出售。 */
  enabled: boolean
  exchangeEnabled: boolean
  reverseExchangeEnabled: boolean
  pointsPerLot: number
  coinsPerLot: number
  feeBasisPoints: number
  /** 最近一次交易费率变化时的总版本；旧后端可能省略。 */
  tradeVersion?: number
  version: number
  groupSize: number
  transportReady: boolean
}

export function marketTradingEnabled(settings: MarketSettings | null | undefined) {
  return settings?.marketEntryVisible === true && settings.enabled === true
}

export function walletExchangeEnabled(
  settings: MarketSettings | null | undefined,
  direction: ExchangeDirection,
) {
  return (
    settings?.walletEntryVisible === true &&
    (direction === 'points_to_coins'
      ? settings.exchangeEnabled === true
      : settings.reverseExchangeEnabled === true)
  )
}

export type MarketWallet = {
  points: string
  availableCoins: string
  frozenCoins: string
}

export type MarketAccount = {
  id: number
  label: string
  serverId: number
  platform: number
  matchPool?: string
  online: boolean
  busyReason: string | null
  tradeOrderId?: string | null
  sampledAt?: string
  capabilities?: { ready: boolean; message: string }
}

export type Listing = {
  sellGroupId?: string | null
  id: string
  flowerId: number
  flowerName: string
  sellerDisplayName: string
  accountId: number
  serverId: number
  platform: number
  matchPool?: string
  groups: number
  remainingGroups: number
  reservedGroups: number
  pricePerGroup: string
  status: string
  createdAt: string
  maxAppointCost: number
}

export type MarketOrderSummary = { pendingBuyerCount: number }
export type MarketListingMode = 'password' | 'plain' | 'unknown'
export const marketListingMode = (mode: MarketListingMode | undefined) =>
  mode === 'password' ? '密码架' : mode === 'plain' ? '普通架' : '待确认'

export type MarketOrder = {
  checkoutId?: string | null
  deliveryRole?:
    | 'seller_preparing'
    | 'seller_ready'
    | 'buyer_active'
    | 'seller_cleanup'
    | 'queued'
    | 'finished'
  queue?: { position: number; aheadOrders: number; aheadGroups: number } | null
  cancelRequested?: boolean
  id: string
  status: string
  phase: string
  failureReason?: string | null
  listingMode?: MarketListingMode
  groups: number
  completedGroups: number
  unitPrice: string
  totalCoins: string
  paidCoins: string
  refundCoins: string
  feeCoins: string
  liabilitySettlement?: {
    liableRole: 'buyer' | 'seller'
    recipient: 'buyer' | 'seller'
    round: number
    amount: string
    feeCoins: string
    decidedAt: number
    reason?: string
  }
  createdAt: string
  updatedAt: string
  events: { id: number; at: string; phase: string; message: string }[]
  cancelAllowed: boolean
  viewerRole?: 'buyer' | 'seller' | null
  buyerAccountId: number
  sellerAccountId: number
  flowerId: number
}

// 排位仅使用服务端同一买家的子单快照，不能从当前页排序或卖家人数推算。
export function marketOrderQueue(order: MarketOrder) {
  const q = order.queue
  if (
    !q ||
    terminalOrder(order.status) ||
    order.cancelRequested ||
    !['queued', 'seller_preparing', 'seller_ready'].includes(
      order.deliveryRole || (order.status === 'queued' ? 'queued' : ''),
    ) ||
    !Number.isSafeInteger(q.position) ||
    !Number.isSafeInteger(q.aheadOrders) ||
    !Number.isSafeInteger(q.aheadGroups) ||
    q.aheadOrders < 0 ||
    q.aheadGroups < 0 ||
    q.position !== q.aheadOrders + 1
  ) {
    return null
  }
  return {
    title: `买家交割队列 · 当前第 ${q.position} 笔`,
    progress:
      q.aheadOrders > 0
        ? `前面还有 ${q.aheadOrders} 笔，尚有 ${q.aheadGroups} 组未成交（买家最多并发 ${BUYER_MAX_CONCURRENT_ORDERS} 位卖家，空出并发槽后自动接入）。`
        : '前面已无待交割订单，等待本单准备或并发交割接入。',
  }
}

export type ExchangeDirection = 'points_to_coins' | 'coins_to_points'
export type ExchangeQuote = {
  direction: ExchangeDirection
  lots: number
  points: string
  coins: string
  settingsVersion: number
  pointsAfter?: string
  availableCoinsAfter?: string
  frozenCoins?: string
}

export type PendingMarketWrite = {
  ownerId: number
  requestId: string
  kind: 'exchange' | 'order'
  body: Record<string, unknown>
  summary: string
}

// 整数果贸币始终按十进制字符串显示，不经过 Number，避免大额精度损失。
export function coinText(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return '—'
  const str = String(value)
  if (!/^\d+$/.test(str)) return '—'
  return BigInt(str).toLocaleString('zh-CN')
}

export function integerInput(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function orderTotal(price: unknown, groups: unknown): string | null {
  if (!/^\d+$/.test(String(price)) || !integerInput(groups)) return null
  return (BigInt(String(price)) * BigInt(groups as number)).toString()
}

export function marketData<T>(response: { data: any }): T {
  if (response.data?.success !== true || response.data?.data == null) {
    throw new Error(response.data?.message || '返回数据异常，请刷新核对')
  }
  return response.data.data as T
}

export const marketError = (error: any) =>
  error.response?.data?.message || error.message || '请求失败，请稍后核对'

export const isUnknownWrite = (error: any) =>
  !error.localOnly &&
  (!error.response ||
    error.response.status >= 500 ||
    error.response?.data?.code === 'REQUEST_CONFLICT')

export const marketStatus = (value: string) =>
  (
    ({
      open: '在售',
      active: '在售',
      reserved: '交割中',
      closed: '已下架',
      paused: '已暂停出售',
      sold: '已售完',
      sold_out: '已售完',
      completed: '已完成',
      partial: '部分成交',
      partially_completed: '部分成交',
      cancelled: '已取消',
      failed: '已失败',
      pending: '等待执行',
      queued: '等待执行',
      running: '交割中',
      cancel_requested: '正在安全取消',
      reconciling: '正在核对',
      manual_review: '待人工核对',
      preparing: '双方准备',
      executing: '交割中',
      delivery_unknown: '交割结果待核对',
      releasing: '安全释放中',
      cancelling: '正在安全取消',
    }) as Record<string, string>
  )[value] ||
  value ||
  '待同步'

export const marketPhase = (value: string) =>
  (
    ({
      escrow: '额度托管',
      preparing: '双方准备',
      readiness: '双方准备',
      friendship: '互为好友',
      listing: '上架交割',
      buying: '买入确认',
      delivery: '分轮交割',
      settling: '结算',
      completed: '完成',
      cleanup: '安全清理',
      reconciling: '正在核对',
      queued: '等待执行',
      prepare: '交易准备',
      seller_prepare: '卖家提前准备',
      seller_wait: '卖家准备就绪，等待买家',
      friends: '核对好友',
      apply: '申请好友',
      accept: '通过申请',
      friends_verify: '确认互为好友',
      put: '上架水果',
      buy: '买入水果',
      proof: '核对成交证据',
      cancel: '取消未成交部分',
      release: '安全释放',
      finished: '完成',
      cancelled: '已取消',
    }) as Record<string, string>
  )[value] ||
  value ||
  '等待执行'

export const terminalOrder = (status: string) =>
  ['completed', 'partial', 'partially_completed', 'cancelled', 'failed'].includes(status)

export const isMarketId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)

export function confirmedPrice(value: string) {
  const price = Number(value)
  return /^\d+$/.test(value) && integerInput(price) && price <= 50_000_000_000 ? price : null
}

export function pendingKey(ownerId: number, kind: PendingMarketWrite['kind']) {
  return `flower-market-pending:${ownerId}:${kind}`
}

export function readPending(
  storage: Pick<Storage, 'getItem'>,
  ownerId: number,
  kind: PendingMarketWrite['kind'],
) {
  const raw = storage.getItem(pendingKey(ownerId, kind))
  if (!raw) return null
  const pending = JSON.parse(raw)
  if (
    pending.ownerId !== ownerId ||
    pending.kind !== kind ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      pending.requestId,
    ) ||
    !pending.body ||
    typeof pending.body !== 'object' ||
    Array.isArray(pending.body) ||
    typeof pending.summary !== 'string'
  ) {
    throw new Error('待核对请求格式异常，请先查看流水或订单')
  }
  const body = pending.body
  if (
    kind === 'exchange'
      ? !['points_to_coins', 'coins_to_points'].includes(body.direction) ||
        !integerInput(body.lots) ||
        !Number.isSafeInteger(body.settingsVersion) ||
        !/^\d+(?:\.\d{1,2})?$/.test(body.points) ||
        !/^\d+$/.test(body.coins)
      : !isMarketId(body.listingId) ||
        !integerInput(body.accountId) ||
        !integerInput(body.groups) ||
        body.groups > 20 ||
        !Number.isSafeInteger(body.settingsVersion) ||
        !integerInput(body.expectedPricePerGroup) ||
        !integerInput(body.serverId) ||
        !Number.isSafeInteger(body.platform) ||
        !integerInput(body.sellerAccountId)
  ) {
    throw new Error('待核对请求内容异常，请先查看流水或订单')
  }
  return pending as PendingMarketWrite
}

export function persistPending(
  storage: Pick<Storage, 'setItem'>,
  pending: PendingMarketWrite,
) {
  try {
    storage.setItem(pendingKey(pending.ownerId, pending.kind), JSON.stringify(pending))
  } catch {
    const error = new Error('无法保存待核对请求，操作尚未发出。请确认浏览器会话存储可用后再试。')
    Object.assign(error, { localOnly: true })
    throw error
  }
}
