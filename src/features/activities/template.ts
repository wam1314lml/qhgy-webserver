import type { ActivityConfig, ActivityReward } from './types'

const BEIJING_OFFSET_MS = 8 * 3_600_000
const DAY_MS = 86_400_000

interface BeijingParts {
  year: number
  month: number
  day: number
}

function beijingParts(timestamp: number): BeijingParts {
  const date = new Date(timestamp + BEIJING_OFFSET_MS)
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  }
}

function beijingTimestamp(year: number, month: number, day: number, hour: number, minute: number): number {
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0) - BEIJING_OFFSET_MS
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function nextMonth(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }
}

function isMonthlyActivity(item: Pick<ActivityConfig, 'type' | 'startAt' | 'endAt'>): boolean {
  if (item.type === 'sign_in') return true
  const start = beijingParts(item.startAt)
  const end = beijingParts(Math.max(item.startAt, item.endAt - 1))
  const durationDays = (item.endAt - item.startAt) / DAY_MS
  return start.year === end.year && start.month === end.month && durationDays >= 25
}

export function suggestNextActivityPeriod(
  item: Pick<ActivityConfig, 'type' | 'startAt' | 'endAt'>,
  now = Date.now(),
): { startAt: number; endAt: number; targetYear?: number; targetMonth?: number } {
  const current = beijingParts(now)
  if (isMonthlyActivity(item)) {
    const end = beijingParts(Math.max(item.startAt, item.endAt - 1))
    const afterEnd = nextMonth(end.year, end.month)
    const useCurrent =
      afterEnd.year < current.year ||
      (afterEnd.year === current.year && afterEnd.month < current.month)
    const target = useCurrent ? { year: current.year, month: current.month } : afterEnd
    const lastDay = daysInMonth(target.year, target.month)
    return {
      startAt: beijingTimestamp(target.year, target.month, 1, 0, 0),
      endAt: beijingTimestamp(target.year, target.month, lastDay, 23, 59),
      targetYear: target.year,
      targetMonth: target.month,
    }
  }

  const rawDuration = Math.max(3_600_000, item.endAt - item.startAt)
  const spanDays = Math.round(rawDuration / DAY_MS)
  if (spanDays >= 1) {
    const base = item.endAt > now ? beijingParts(Math.max(item.startAt, item.endAt - 1) + DAY_MS) : current
    const startAt = beijingTimestamp(base.year, base.month, base.day, 0, 0)
    const endBase = beijingParts(startAt + (spanDays - 1) * DAY_MS)
    const endAt = beijingTimestamp(endBase.year, endBase.month, endBase.day, 23, 59)
    return { startAt, endAt }
  }

  const baseStart = Math.floor(Math.max(now, item.endAt) / 60_000) * 60_000
  return { startAt: baseStart, endAt: baseStart + rawDuration }
}

export function suggestNextActivityTitle(
  title: string,
  target?: { targetYear?: number; targetMonth?: number },
): string {
  const trimmed = (title || '').trim()
  let next = trimmed
  if (target?.targetYear && target?.targetMonth) {
    const yearMonthPattern = /(20\d{2})\s*年\s*(1[0-2]|0?[1-9])\s*月/
    const monthPattern = /(^|[^\d])(1[0-2]|[1-9])月/
    if (yearMonthPattern.test(trimmed)) {
      next = trimmed.replace(yearMonthPattern, `${target.targetYear}年${target.targetMonth}月`)
    } else if (monthPattern.test(trimmed)) {
      next = trimmed.replace(monthPattern, `$1${target.targetMonth}月`)
    }
  }
  if (!next || next === trimmed) {
    const suffix = '（副本）'
    const base = trimmed.endsWith(suffix) ? trimmed.slice(0, -suffix.length) : trimmed
    const maxBase = Math.max(0, 100 - Array.from(suffix).length)
    next = `${Array.from(base).slice(0, maxBase).join('')}${suffix}`
  }
  return Array.from(next).slice(0, 100).join('')
}

export function buildActivityFromTemplate(
  source: ActivityConfig,
  generateId: () => string,
  now = Date.now(),
): ActivityConfig {
  const period = suggestNextActivityPeriod(source, now)
  const rewards: ActivityReward[] = Array.isArray(source.rewards)
    ? source.rewards.map((reward) => ({
        ...JSON.parse(JSON.stringify(reward)),
        id: `reward_${generateId()}`,
        options: Array.isArray(reward.options)
          ? reward.options.map((option) => ({
              ...JSON.parse(JSON.stringify(option)),
              id: `option_${generateId()}`,
            }))
          : [],
      }))
    : []

  return {
    id: 0,
    type: source.type,
    title: suggestNextActivityTitle(source.title, period),
    description: source.description ?? '',
    backgroundUrl: source.backgroundUrl ?? null,
    startAt: period.startAt,
    endAt: period.endAt,
    enabled: true,
    quota: source.type === 'guild_rally' && source.quota ? { ...source.quota } : null,
    rewards,
  }
}
