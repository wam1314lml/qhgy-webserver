export type AccountCardMode = 'normal' | 'compact'

export const ACCOUNT_CARD_MODE_STORAGE_KEY = 'qhgy_account_card_mode'
export const DEFAULT_ACCOUNT_CARD_MODE: AccountCardMode = 'normal'

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

export function normalizeAccountCardMode(raw: unknown): AccountCardMode {
  return raw === 'compact' ? 'compact' : DEFAULT_ACCOUNT_CARD_MODE
}

export function readAccountCardMode(storage?: StorageReader | null): AccountCardMode {
  const target = storage === undefined ? getDefaultStorage() : storage
  if (!target) return DEFAULT_ACCOUNT_CARD_MODE
  try {
    return normalizeAccountCardMode(target.getItem(ACCOUNT_CARD_MODE_STORAGE_KEY))
  } catch {
    return DEFAULT_ACCOUNT_CARD_MODE
  }
}

export function saveAccountCardMode(
  mode: AccountCardMode,
  storage?: StorageWriter | null,
): boolean {
  const normalized = normalizeAccountCardMode(mode)
  const target = storage === undefined ? getDefaultStorage() : storage
  if (!target) return false
  try {
    target.setItem(ACCOUNT_CARD_MODE_STORAGE_KEY, normalized)
    return true
  } catch {
    return false
  }
}
