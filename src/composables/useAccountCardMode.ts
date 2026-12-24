import { computed, ref } from 'vue'
import {
  ACCOUNT_CARD_MODE_STORAGE_KEY,
  normalizeAccountCardMode,
  readAccountCardMode,
  saveAccountCardMode,
  type AccountCardMode,
} from '@/utils/accountCardMode'

const cardMode = ref<AccountCardMode>(readAccountCardMode())
let storageListenerBound = false

function ensureStorageSync() {
  if (storageListenerBound || typeof window === 'undefined') return
  storageListenerBound = true
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === null || event.key === ACCOUNT_CARD_MODE_STORAGE_KEY) {
      cardMode.value = readAccountCardMode()
    }
  })
}

export function useAccountCardMode() {
  ensureStorageSync()

  const isCompactCardMode = computed(() => cardMode.value === 'compact')

  const setCardMode = (nextMode: AccountCardMode): boolean => {
    const normalized = normalizeAccountCardMode(nextMode)
    cardMode.value = normalized
    return saveAccountCardMode(normalized)
  }

  const toggleCardMode = (): boolean => {
    return setCardMode(cardMode.value === 'compact' ? 'normal' : 'compact')
  }

  return {
    cardMode,
    isCompactCardMode,
    setCardMode,
    toggleCardMode,
  }
}

export type { AccountCardMode }
