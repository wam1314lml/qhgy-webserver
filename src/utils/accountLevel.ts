export type MembershipDisplayStatus = 'active' | 'inactive' | 'unknown'

export interface AccountLevelState {
  level: number
  lvlExp: number | null
  lvlExpMax: number | null
  isMaxLevel: boolean
  hasExp: boolean
  progressPercent: number
  hasMinimalFill: boolean
  expText: string
  percentText: string
  expTooltip: string
  privilegeStatus: MembershipDisplayStatus
  privilegeExpireAt: number | null
  privilegeLabel: string
  privilegeTooltip: string
  adCardStatus: MembershipDisplayStatus
  adCardExpireAt: number | null
  adCardLabel: string
  adCardTooltip: string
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

export function formatExpCompact(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0'
  if (value >= 100_000_000) {
    return `${parseFloat((value / 100_000_000).toFixed(2))}亿`
  }
  if (value >= 10_000) {
    return `${parseFloat((value / 10_000).toFixed(1))}万`
  }
  return String(Math.floor(value))
}

function formatRemainDuration(diffMs: number): string {
  const totalHours = Math.floor(diffMs / 3_600_000)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days > 0) return hours > 0 ? `剩余 ${days}天${hours}小时` : `剩余 ${days}天`
  if (hours > 0) return `剩余 ${hours}小时`
  const minutes = Math.max(1, Math.floor(diffMs / 60_000))
  return `剩余 ${minutes}分钟`
}

function formatExpireDate(ts: number): string {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

function resolveCardState(
  activeFlag: unknown,
  expireAtRaw: unknown,
  now: number,
): { status: MembershipDisplayStatus; expireAt: number | null } {
  const expireAt = positiveTimestamp(expireAtRaw)
  if (expireAt !== null) {
    return { status: expireAt > now ? 'active' : 'inactive', expireAt }
  }
  if (typeof activeFlag === 'boolean') {
    return { status: activeFlag ? 'active' : 'inactive', expireAt: null }
  }
  return { status: 'unknown', expireAt: null }
}

function buildMembershipTooltip(
  name: string,
  state: { status: MembershipDisplayStatus; expireAt: number | null },
  now: number,
): string {
  if (state.status === 'active') {
    if (state.expireAt !== null) {
      return `${name}：已生效（${formatRemainDuration(state.expireAt - now)}，至 ${formatExpireDate(state.expireAt)}）`
    }
    return `${name}：已生效`
  }
  if (state.status === 'inactive') {
    return state.expireAt !== null
      ? `${name}：已过期（${formatExpireDate(state.expireAt)}）`
      : `${name}：未开通`
  }
  return `${name}状态待脚本同步`
}

/**
 * 解析奇幻果园 playerAttrs 中的等级、经验、VIP 特权卡与免广告卡展示数据。
 * 严格遵循不伪造原则：旧脚本未上报字段返回 unknown / 待同步，到期时间结合本地时钟实时核验。
 */
export function resolveAccountLevelState(attrs: unknown, now = Date.now()): AccountLevelState {
  const raw = attrs && typeof attrs === 'object' ? (attrs as Record<string, unknown>) : {}
  const level = nonNegInteger(raw.level) ?? 0
  const lvlExp = nonNegInteger(raw.lvlExp)
  const lvlExpMax = nonNegInteger(raw.lvlExpMax)
  const isMaxLevel = raw.isMaxLevel === true || (lvlExpMax === 0 && level > 0)

  let hasExp = false
  let progressPercent = 0
  let hasMinimalFill = false
  let expText = '待同步'
  let percentText = ''
  let expTooltip = `等级：Lv.${level}（经验待脚本同步）`

  if (isMaxLevel) {
    hasExp = true
    progressPercent = 100
    expText = '已满级'
    percentText = 'MAX'
    expTooltip = lvlExp !== null
      ? `等级：Lv.${level}（已满级）｜当前经验：${lvlExp.toLocaleString('zh-CN')}`
      : `等级：Lv.${level}（已满级）`
  } else if (lvlExp !== null && lvlExpMax !== null && lvlExpMax > 0) {
    hasExp = true
    const clampedRatio = Math.min(1, Math.max(0, lvlExp / lvlExpMax))
    progressPercent = Number((clampedRatio * 100).toFixed(2))
    hasMinimalFill = lvlExp > 0 && progressPercent < 2.5
    const displayPercent = Math.min(100, Math.floor((lvlExp / lvlExpMax) * 100))
    percentText = `${displayPercent}%`
    expText = `${formatExpCompact(lvlExp)}/${formatExpCompact(lvlExpMax)}`
    const remaining = Math.max(0, lvlExpMax - lvlExp)
    expTooltip = `等级：Lv.${level}｜经验：${lvlExp.toLocaleString('zh-CN')} / ${lvlExpMax.toLocaleString('zh-CN')}（${percentText}）｜距升级还差 ${remaining.toLocaleString('zh-CN')}`
  }

  const priv = resolveCardState(raw.hasPrivilege, raw.privilegeExpireAt, now)
  const ad = resolveCardState(raw.hasAdCard, raw.adCardExpireAt, now)

  return {
    level,
    lvlExp,
    lvlExpMax,
    isMaxLevel,
    hasExp,
    progressPercent,
    hasMinimalFill,
    expText,
    percentText,
    expTooltip,
    privilegeStatus: priv.status,
    privilegeExpireAt: priv.expireAt,
    privilegeLabel: 'VIP',
    privilegeTooltip: buildMembershipTooltip('VIP 特权', priv, now),
    adCardStatus: ad.status,
    adCardExpireAt: ad.expireAt,
    adCardLabel: '免广',
    adCardTooltip: buildMembershipTooltip('免广告卡', ad, now),
  }
}
