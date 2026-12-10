import { onBeforeUnmount, onMounted, ref } from 'vue'
import axios from './axios'
import { marketData, type MarketSettings } from './flowerMarket'

export const FLOWER_MARKET_SETTINGS_UPDATED = 'flowerMarketSettingsUpdated'

const sharedMarketEntryVisible = ref(false)
const sharedWalletEntryVisible = ref(false)
const sharedLoaded = ref(false)
let sharedVersion = 0
let inFlight: Promise<void> | null = null

export function resetFlowerMarketEntries() {
  sharedVersion++
  inFlight = null
  sharedMarketEntryVisible.value = false
  sharedWalletEntryVisible.value = false
  sharedLoaded.value = false
}

export async function refreshFlowerMarketEntries(): Promise<void> {
  const token = localStorage.getItem('token')
  if (!token) {
    resetFlowerMarketEntries()
    return
  }
  if (inFlight) return inFlight
  const request = ++sharedVersion
  let task: Promise<void> | null = null
  task = (async () => {
    try {
      const response = await axios.get('/api/flower-market/settings', {
        handleErrorLocally: true,
        headers: { Authorization: `Bearer ${token}` },
      })
      if (request !== sharedVersion || localStorage.getItem('token') !== token) return
      const settings = marketData<MarketSettings>(response)
      sharedMarketEntryVisible.value = settings.marketEntryVisible === true
      sharedWalletEntryVisible.value = settings.walletEntryVisible === true
      sharedLoaded.value = true
    } catch {
      // 未开放或接口暂不可达时不展示入口，等待下次聚焦/管理员保存后重读。
    } finally {
      if (inFlight === task) inFlight = null
    }
  })()
  inFlight = task
  return task
}

/** 导航栏与首页入口控制：严格遵守后端 marketEntryVisible / walletEntryVisible 开关。 */
export function useFlowerMarketEntries() {
  const update = () => {
    void refreshFlowerMarketEntries()
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === 'token' || event.key === 'user' || event.key === null) {
      if (!localStorage.getItem('token')) resetFlowerMarketEntries()
      else void refreshFlowerMarketEntries()
    }
  }
  const onLogout = () => resetFlowerMarketEntries()

  onMounted(() => {
    if (localStorage.getItem('token')) void refreshFlowerMarketEntries()
    window.addEventListener('focus', update)
    window.addEventListener(FLOWER_MARKET_SETTINGS_UPDATED, update)
    window.addEventListener('userInfoUpdated', update)
    window.addEventListener('storage', onStorage)
    window.addEventListener('logout', onLogout)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('focus', update)
    window.removeEventListener(FLOWER_MARKET_SETTINGS_UPDATED, update)
    window.removeEventListener('userInfoUpdated', update)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('logout', onLogout)
  })

  return {
    marketEntryVisible: sharedMarketEntryVisible,
    walletEntryVisible: sharedWalletEntryVisible,
    entriesLoaded: sharedLoaded,
    refreshEntries: refreshFlowerMarketEntries,
  }
}

/** 页面在重新聚焦或管理员保存设置后重读操作开关，不引入额外轮询。 */
export function useFlowerMarketSettingsRefresh(refresh: () => Promise<unknown>) {
  const update = () => {
    void refresh()
  }
  onMounted(() => {
    window.addEventListener('focus', update)
    window.addEventListener(FLOWER_MARKET_SETTINGS_UPDATED, update)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('focus', update)
    window.removeEventListener(FLOWER_MARKET_SETTINGS_UPDATED, update)
  })
}
