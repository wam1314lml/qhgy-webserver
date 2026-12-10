import { computed, ref, watch, onMounted, onUnmounted, type Ref } from 'vue'
import { accountCardOrderStorageKey, applyAccountCardOrder, clearAccountCardOrder, readAccountCardOrder, resolveAccountCardOrderOwner, saveAccountCardOrder } from './accountCardOrder'

// Display preference only: never mutate the service list or call an account API.
export function useAccountCardOrder<T extends { id: number }>(accounts: Ref<T[]>, user: () => unknown, busy: () => boolean) {
  const owner = computed(() => resolveAccountCardOrderOwner(user()))
  const saved = ref<number[]>(readAccountCardOrder(owner.value))
  const orderModalOpen = ref(false)
  const orderedAccounts = computed(() => applyAccountCardOrder(accounts.value, saved.value).ordered)
  const serverDefaultAccountOrder = computed(() => accounts.value.map(a => a.id))
  watch(owner, value => { orderModalOpen.value = false; saved.value = readAccountCardOrder(value) }, { flush: 'sync' })
  watch(busy, value => { if (value) orderModalOpen.value = false })
  watch(() => accounts.value.map(a => a.id).join(','), () => {
    if (!accounts.value.length || !saved.value.length) return
    const next = applyAccountCardOrder(accounts.value, saved.value)
    if (!next.pruned) return
    saved.value = next.keptIds.length ? next.normalizedOrder : []
    saveAccountCardOrder(owner.value, saved.value)
  })
  function openOrderModal() {
    if (!busy() && orderedAccounts.value.length > 1) orderModalOpen.value = true
  }
  function handleSaveAccountOrder(payload: { order: number[]; resetToDefault: boolean }) {
    if (!orderModalOpen.value || busy()) return false
    saved.value = payload.resetToDefault ? [] : applyAccountCardOrder(accounts.value, payload.order).normalizedOrder
    const ok = payload.resetToDefault ? clearAccountCardOrder(owner.value) : saveAccountCardOrder(owner.value, saved.value)
    orderModalOpen.value = false
    return ok
  }
  function handleStorage(event: StorageEvent) {
    const key = accountCardOrderStorageKey(owner.value)
    if (event.key === null || (key && event.key === key)) {
      orderModalOpen.value = false
      saved.value = readAccountCardOrder(owner.value)
    }
  }
  onMounted(() => window.addEventListener('storage', handleStorage))
  onUnmounted(() => window.removeEventListener('storage', handleStorage))
  return { orderedAccounts, serverDefaultAccountOrder, orderModalOpen, openOrderModal, handleSaveAccountOrder }
}
