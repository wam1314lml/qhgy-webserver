export interface UpdateLogSection {
  heading: string
  items: string[]
}

export interface UpdateLogEntry {
  id: number
  title: string
  date_label: string
  update_no: string
  sections: UpdateLogSection[]
  is_published: boolean
  published_at: string
  created_at?: string
  updated_at?: string
}

export const UPDATE_LOG_READ_STORAGE_KEY = 'qhgy_changelog_last_read_id'

export function getLastReadUpdateLogId(): number {
  try {
    const raw = localStorage.getItem(UPDATE_LOG_READ_STORAGE_KEY)
    const parsed = Number(raw)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

export function markUpdateLogRead(latestId: number): void {
  if (!Number.isSafeInteger(latestId) || latestId <= 0) return
  try {
    const current = getLastReadUpdateLogId()
    if (latestId > current) {
      localStorage.setItem(UPDATE_LOG_READ_STORAGE_KEY, String(latestId))
    }
  } catch {
    // 忽略隐私模式或存储配额异常
  }
}

export function hasUnreadUpdateLog(latestId: number): boolean {
  return Number.isSafeInteger(latestId) && latestId > 0 && latestId > getLastReadUpdateLogId()
}

const CN_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九']

function toChineseNumber(num: number): string {
  if (!Number.isInteger(num) || num <= 0) return ''
  if (num < 10) return CN_DIGITS[num]
  if (num === 10) return '十'
  if (num < 20) return `十${CN_DIGITS[num % 10]}`
  if (num < 100) {
    const tens = Math.floor(num / 10)
    const ones = num % 10
    return `${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`
  }
  return String(num)
}

export function formatChineseDate(raw?: string | null): string {
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return String(raw)
  const year = String(date.getFullYear())
    .split('')
    .map((ch) => CN_DIGITS[Number(ch)] ?? ch)
    .join('')
  const month = toChineseNumber(date.getMonth() + 1)
  const day = toChineseNumber(date.getDate())
  return `${year}年${month}月${day}日`
}

export function formatUpdateLogMeta(entry: Pick<UpdateLogEntry, 'date_label' | 'update_no' | 'published_at'>): string {
  const datePart = (entry.date_label || '').trim() || formatChineseDate(entry.published_at)
  const noPart = (entry.update_no || '').trim()
  if (datePart && noPart) return `${datePart} · ${noPart}`
  return datePart || noPart || ''
}
