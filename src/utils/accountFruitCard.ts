export interface FruitCardEntry {
  iid: number
  name: string
  num: number
  expireAt: number | null
}

export interface AccountFruitCardState {
  hasFruitCard: boolean
  fruitCard: number
  fruitCards: FruitCardEntry[]
  fruitCardTooltip: string
}

const nonNegInteger = (value: unknown): number | null => {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isSafeInteger(num) && num >= 0 ? num : null
}

const positiveTimestamp = (value: unknown): number | null => {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') return null
  const num = typeof value === 'string' && !/^\d+$/.test(value) ? Date.parse(value) : Number(value)
  return Number.isFinite(num) && num > 0 && num <= 8640000000000000 ? Math.floor(num) : null
}

function formatRemainShort(diffMs: number): string {
  const totalHours = Math.floor(diffMs / 3_600_000)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days > 0) return hours > 0 ? `剩${days}天${hours}小时` : `剩${days}天`
  if (hours > 0) return `剩${hours}小时`
  const minutes = Math.max(1, Math.floor(diffMs / 60_000))
  return `剩${minutes}分钟`
}

/**
 * 解析奇幻果园 playerAttrs 中的实体水果礼盒果卡数量与明细。
 * 若脚本上报了带 expireAt 的 fruitCards 明细，则结合本地时钟实时剔除已过期卡；
 * 旧脚本尚未上报时返回 hasFruitCard=false，绝不伪造 0。
 */
export function resolveAccountFruitCardState(attrs: unknown, now = Date.now()): AccountFruitCardState {
  const raw = attrs && typeof attrs === 'object' ? (attrs as Record<string, unknown>) : {}

  if (Array.isArray(raw.fruitCards)) {
    const activeCards: FruitCardEntry[] = []
    let total = 0
    for (const item of raw.fruitCards) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const iid = nonNegInteger(row.iid)
      const num = nonNegInteger(row.num)
      if (iid === null || iid <= 0 || num === null || num <= 0) continue
      const expireAt = positiveTimestamp(row.expireAt)
      if (expireAt !== null && expireAt <= now) continue
      const name = typeof row.name === 'string' && row.name.trim() !== '' ? row.name.trim() : `果卡#${iid}`
      activeCards.push({ iid, name, num, expireAt })
      total += num
    }

    const detail = activeCards
      .map((card) => (card.expireAt !== null
        ? `${card.name} ×${card.num}（${formatRemainShort(card.expireAt - now)}）`
        : `${card.name} ×${card.num}`))
      .join('、')

    return {
      hasFruitCard: true,
      fruitCard: total,
      fruitCards: activeCards,
      fruitCardTooltip: total > 0
        ? `果卡：${total.toLocaleString('zh-CN')}｜${detail}`
        : '果卡：0（当前无有效实体水果礼盒果卡）',
    }
  }

  const scalar = nonNegInteger(raw.fruitCard)
  if (scalar !== null) {
    return {
      hasFruitCard: true,
      fruitCard: scalar,
      fruitCards: [],
      fruitCardTooltip: scalar > 0
        ? `果卡：${scalar.toLocaleString('zh-CN')}`
        : '果卡：0（当前无有效实体水果礼盒果卡）',
    }
  }

  return {
    hasFruitCard: false,
    fruitCard: 0,
    fruitCards: [],
    fruitCardTooltip: '果卡数量待脚本同步',
  }
}
