import userHeads from '../data/user-heads.json'

const ASSET_ID_RE = /^(0|[1-9]\d{0,19})$/
const HEAD_MANIFEST = userHeads as Record<string, string>

const CARD_WATERMARK_FRUITS = [
  '/fruit-icons/54015.c23b0ccc4cab.png',
  '/fruit-icons/54018.d9db6af36ae9.png',
  '/fruit-icons/54029.8f9869fc2377.png',
  '/fruit-icons/52116.5e0c9cfda8b7.png',
  '/fruit-icons/53075.2333a6ae6684.png',
  '/fruit-icons/52127.cd66e58e6dce.png',
] as const

function parseSafeAvatarId(value: unknown): string | null {
  if (value === null || value === undefined || typeof value === 'boolean') return null
  const text = String(value).trim()
  return ASSET_ID_RE.test(text) ? text : null
}

/**
 * 从账号 Redis 快照提取奇幻果园官方头像 ID（user.user.head -> playerAttrs.avatar）。
 */
export function extractAccountAvatarId(record: unknown): string | null {
  if (!record || typeof record !== 'object') return null
  const raw = record as Record<string, unknown>
  const attrs = raw.playerAttrs && typeof raw.playerAttrs === 'object'
    ? (raw.playerAttrs as Record<string, unknown>)
    : null
  return parseSafeAvatarId(attrs?.avatar)
}

/**
 * 按本地官方头像清单白名单映射 URL，避免陌生编号产生 404。
 */
export function resolveAccountAvatarUrl(avatarId: string | null): string {
  if (!avatarId) return ''
  const url = HEAD_MANIFEST[avatarId]
  return typeof url === 'string' && url.startsWith('/user-heads/') ? url : ''
}

export function getAccountFallbackInitial(nickname: unknown): string {
  const clean = String(nickname ?? '').trim()
  const withoutServer = clean.includes('.') ? clean.slice(clean.indexOf('.') + 1).trim() : clean
  return (withoutServer || clean).slice(0, 1) || '果'
}

export function getAccountCardWatermark(accountId: number): string {
  const idx = Math.abs(Math.trunc(Number(accountId) || 0)) % CARD_WATERMARK_FRUITS.length
  return CARD_WATERMARK_FRUITS[idx]
}
