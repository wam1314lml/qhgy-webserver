import { announcementOwner } from './announcementSnooze'

export const ACCOUNT_CARD_ORDER_STORAGE_PREFIX = 'qhgy:account-card-order:v1:'
const MAX_SAVED_ACCOUNT_CARD_IDS = 200

export interface AccountCardOrderStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface AccountCardOrderPayload {
  version: 1
  order: number[]
}

export interface ApplyAccountCardOrderResult<T extends { id: number }> {
  ordered: T[]
  normalizedOrder: number[]
  keptIds: number[]
  pruned: boolean
  hasCustomOrder: boolean
}

function getDefaultStorage(): AccountCardOrderStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function normalizeOwnerCandidate(value: unknown): string {
  const owner = announcementOwner(value).trim()
  if (!owner || owner === 'id:' || owner === 'name:') return ''
  return owner
}

export function resolveAccountCardOrderOwner(user: unknown, fallbackUserRaw?: string | null): string {
  const direct = normalizeOwnerCandidate(user)
  if (direct) return direct
  if (fallbackUserRaw !== undefined) {
    return normalizeOwnerCandidate(fallbackUserRaw)
  }
  const storage = getDefaultStorage()
  if (!storage) return ''
  try {
    return normalizeOwnerCandidate(storage.getItem('user'))
  } catch {
    return ''
  }
}

export function accountCardOrderStorageKey(owner: string): string | null {
  const normalized = owner.trim()
  return normalized ? `${ACCOUNT_CARD_ORDER_STORAGE_PREFIX}${encodeURIComponent(normalized)}` : null
}

function extractOrderList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []
  const payload = value as Partial<AccountCardOrderPayload>
  if (payload.version !== 1 || !Array.isArray(payload.order)) return []
  return payload.order
}

export function normalizeAccountCardOrder(value: unknown): number[] {
  const rawList = extractOrderList(value)
  const seen = new Set<number>()
  const result: number[] = []
  for (const item of rawList) {
    if (typeof item !== 'number' || !Number.isSafeInteger(item) || item <= 0) continue
    if (seen.has(item)) continue
    seen.add(item)
    result.push(item)
    if (result.length >= MAX_SAVED_ACCOUNT_CARD_IDS) break
  }
  return result
}

export function readAccountCardOrder(owner: string, storage: AccountCardOrderStorage | null = getDefaultStorage()): number[] {
  const key = accountCardOrderStorageKey(owner)
  if (!key || !storage) return []
  try {
    const raw = storage.getItem(key)
    if (!raw) return []
    return normalizeAccountCardOrder(JSON.parse(raw))
  } catch {
    return []
  }
}

export function clearAccountCardOrder(owner: string, storage: AccountCardOrderStorage | null = getDefaultStorage()): boolean {
  const key = accountCardOrderStorageKey(owner)
  if (!key || !storage) return false
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function saveAccountCardOrder(
  owner: string,
  order: readonly number[],
  storage: AccountCardOrderStorage | null = getDefaultStorage(),
): boolean {
  const key = accountCardOrderStorageKey(owner)
  if (!key || !storage) return false
  const normalized = normalizeAccountCardOrder(order)
  if (normalized.length === 0) {
    return clearAccountCardOrder(owner, storage)
  }
  try {
    const payload: AccountCardOrderPayload = { version: 1, order: normalized }
    storage.setItem(key, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

/**
 * 按当前域名本地保存的顺序排列角色卡片：
 * - 仍在列表中的角色按已保存顺序排列；
 * - 在本机或其他设备被删除的角色会被自动跳过，后续角色自动往前递进；
 * - 新增角色按服务端顺序追加到末尾。
 */
export function applyAccountCardOrder<T extends { id: number }>(
  accounts: readonly T[],
  savedOrder: readonly number[],
): ApplyAccountCardOrderResult<T> {
  const accountMap = new Map<number, T>()
  const serverIds: number[] = []
  for (const account of accounts) {
    const id = Number(account.id)
    if (!Number.isSafeInteger(id) || id <= 0 || accountMap.has(id)) continue
    accountMap.set(id, account)
    serverIds.push(id)
  }

  const normalizedSaved = normalizeAccountCardOrder(savedOrder)
  const keptIds: number[] = []
  const keptSet = new Set<number>()
  for (const id of normalizedSaved) {
    if (!accountMap.has(id) || keptSet.has(id)) continue
    keptSet.add(id)
    keptIds.push(id)
  }

  const appendedIds = serverIds.filter(id => !keptSet.has(id))
  const normalizedOrder = [...keptIds, ...appendedIds]
  const ordered = normalizedOrder.map(id => accountMap.get(id)!)
  const pruned = keptIds.length < normalizedSaved.length
  const hasCustomOrder = keptIds.length > 0 && normalizedOrder.some((id, index) => id !== serverIds[index])

  return { ordered, normalizedOrder, keptIds, pruned, hasCustomOrder }
}

export function moveAccountCardToIndex(order: readonly number[], fromIndex: number, toIndex: number): number[] {
  const list = [...order]
  if (list.length <= 1) return list
  if (fromIndex < 0 || fromIndex >= list.length) return list
  const clampedTarget = Math.max(0, Math.min(list.length - 1, Math.trunc(toIndex)))
  if (fromIndex === clampedTarget) return list
  const [moved] = list.splice(fromIndex, 1)
  list.splice(clampedTarget, 0, moved)
  return list
}
