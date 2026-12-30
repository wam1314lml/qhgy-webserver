<template>
  <SellerMarketOverview
    v-if="accountId && showResources"
    class="market-resource-strip"
    :metrics="resourceMetrics"
    :state="resourceState"
    :status-label="resourceStatusLabel"
    :usable="resourcesUsable"
    :loading="loading"
    :message="resourceMessage"
    :warning="resourceWarning"
    :sampled-at-text="sampledAtText"
  />
  <div
    v-if="accountId"
    class="trade-checks"
    :class="{
      'buyer-checks': role === '买家',
      'has-issues': !loading && (error || (!awaitingUpdate && result && !result.ready)),
    }"
    aria-live="polite"
    :aria-busy="loading"
  >
    <div class="check-heading">
      <div class="check-title">
        <strong>{{ role }}交易条件</strong>
        <small class="check-time"
          >状态时间：{{ result?.sampledAt ? new Date(result.sampledAt).toLocaleString('zh-CN') : '等待检查' }}</small
        >
      </div>
      <button type="button" class="button" :disabled="loading || disabled" @click="refresh()">
        重新检查
      </button>
    </div>
    <ul class="check-grid" role="list">
      <li
        v-for="row in [online, ...rows.filter((row) => row.key !== 'online')]"
        :key="row.key"
        :class="{ 'check-failed': !row.passed && !loading && !awaitingUpdate }"
      >
        <div class="check-row">
          <span>{{ row.label }}</span>
          <b
            :class="{
              passed: row.passed && !loading && !awaitingUpdate,
              failed: !row.passed && !loading && !awaitingUpdate,
            }"
            >{{ loading ? '检查中…' : awaitingUpdate ? '待更新' : row.passed ? '✔ 通过' : '✘ 未通过' }}</b
          >
        </div>
        <small class="check-message" :tabindex="role === '买家' ? 0 : undefined">{{
          loading ? '正在读取脚本最新状态' : row.message
        }}</small>
      </li>
    </ul>
    <div
      v-if="role === '买家' || loading || error || (!awaitingUpdate && result && !result.ready)"
      class="check-feedback"
      :tabindex="role === '买家' && (loading || error || (!awaitingUpdate && result && !result.ready)) ? 0 : undefined"
      aria-label="交易条件检查提示"
    >
      <small v-if="loading" class="check-loading">正在读取脚本最新状态</small>
      <p v-if="error" class="market-error" role="alert">{{ error }}</p>
      <p v-if="!loading && !awaitingUpdate && result && !result.ready" class="check-hint">
        以上条件未全部通过，暂时无法{{ role === '卖家' ? '挂单' : '购买' }}。
      </p>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SellerMarketOverview from './SellerMarketOverview.vue'
import type { SellerMarketSettings } from '../utils/flowerQuote'
import { marketData, marketError, type TradeEligibility } from '../utils/flowerMarket'

const props = defineProps<{
  accountId: number
  role: '买家' | '卖家'
  read: (id: number) => Promise<any>
  active: () => boolean
  disabled?: boolean
  showResources?: boolean
  autoRefresh?: boolean
  sellerSettings?: SellerMarketSettings | null
}>()
const emit = defineEmits<{
  ready: [value: boolean]
  resourceWarning: [accountId: number, message: string, validForMs: number]
  eligibility: [accountId: number, value: TradeEligibility | null]
}>()

const result = ref<TradeEligibility | null>(null)
const loading = ref(false)
const error = ref('')
const expired = ref(false)
const empty = [
  ['online', '脚本在线检查'],
  ['friend', '好友功能检查'],
  ['market', '果市功能检查'],
  ['friendSlots', '好友位有剩余'],
].map(([key, label]) => ({ key, label, passed: false, message: '等待检查' }))

const awaitingUpdate = computed(
  () => expired.value || !result.value || result.value.resources?.status === 'stale',
)
const rows = computed(() =>
  awaitingUpdate.value
    ? empty.map((row) => ({ ...row, message: '等待更新最新状态' }))
    : result.value?.checks ?? empty,
)
const online = computed(() => rows.value.find((row) => row.key === 'online') ?? empty[0])
const resources = computed(() => result.value?.resources)
const resourcesUsable = computed(
  () =>
    !expired.value &&
    !loading.value &&
    typeof result.value?.serverTime === 'number' &&
    Number.isFinite(result.value.serverTime) &&
    typeof result.value?.expiresAt === 'number' &&
    Number.isFinite(result.value.expiresAt) &&
    result.value.expiresAt > result.value.serverTime &&
    result.value.checks.find((row) => row.key === 'online')?.passed === true &&
    ['ready', 'partial'].includes(resources.value?.status || ''),
)
const resourceState = computed<'ready' | 'pending' | 'offline' | 'stale' | 'error'>(() => {
  if (error.value) return 'error'
  if (expired.value || resources.value?.status === 'stale') return 'stale'
  if (resources.value?.status === 'offline') return 'offline'
  if (resourcesUsable.value) return 'ready'
  return 'pending'
})
const resourceStatusLabel = computed(
  () =>
    ({
      ready: resources.value?.status === 'partial' ? '部分数据待同步' : '脚本在线 · 已同步',
      pending: '资源尚未同步',
      offline: '脚本离线',
      stale: '待更新',
      error: '读取失败',
    })[resourceState.value],
)
const resourceMessage = computed(
  () =>
    error.value ||
    (resourceState.value === 'stale'
      ? '状态待更新，资源数字暂不展示；可等待自动检查，或点击“重新检查”。'
      : resources.value?.message || '等待本角色脚本同步出售资源；未同步项目显示 —。'),
)
const numberText = (value: unknown): string | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value.toLocaleString('zh-CN')
    : null
const resourceWarning = computed(() => {
  const data = resources.value
  const settings = props.sellerSettings
  if (
    props.role !== '卖家' ||
    !resourcesUsable.value ||
    data?.sellableGroups !== 0 ||
    !settings ||
    settings.accountId !== props.accountId
  ) {
    return ''
  }
  const hidden = '当前卖果订单暂不会出现在买家列表中。'
  if (settings.buyPutEnabled === false) {
    return (
      '当前可出售组数为 0，且未开启勾玉购买上架次数。' +
      hidden +
      '可在出售设置中开启“购买上架次数”并设置每日上限，或等待上架次数恢复。'
    )
  }
  if (settings.buyPutEnabled !== true || numberText(settings.buyPutDailyLimit) === null) return ''
  if (settings.buyPutDailyLimit === 0) {
    return (
      '当前可出售组数为 0，勾玉购买上架次数的每日上限为 0，无法购买额外次数。' +
      hidden +
      '可在出售设置中提高每日购买上限。'
    )
  }
  if (numberText(data.boughtPutsToday) !== null && data.boughtPutsToday! >= settings.buyPutDailyLimit) {
    return (
      '当前可出售组数为 0，且勾玉购买上架次数已达每日上限（已购 ' +
      numberText(data.boughtPutsToday) +
      ' / 上限 ' +
      numberText(settings.buyPutDailyLimit) +
      '）。' +
      hidden +
      '可提高每日购买上限，或等待次日次数重置。'
    )
  }
  return ''
})
const resourceMetrics = computed(() => {
  const data = resources.value
  const count = numberText(data?.friendCount)
  const limit = numberText(data?.friendLimit)
  const remaining = resourcesUsable.value ? numberText(data?.remainingPuts) : null
  const bought = resourcesUsable.value ? numberText(data?.boughtPutsToday) : null
  return [
    { key: 'diamond', label: '勾玉', value: numberText(data?.diamond) },
    { key: 'freeShelves', label: '空闲货架', value: numberText(data?.freeShelves) },
    {
      key: 'friends',
      label: '好友数',
      value: count === null && limit === null ? null : (count ?? '—') + ' / ' + (limit ?? '—'),
    },
    {
      key: 'putsToday',
      label: '今日已上架',
      value: numberText(data?.putsToday),
      help:
        '今日已使用的上架次数。剩余可上架次数：' +
        (remaining ?? '待同步') +
        '；今日已购买次数：' +
        (bought ?? '待同步') +
        '。',
    },
    {
      key: 'sellableGroups',
      label: '可出售组数',
      value: numberText(data?.sellableGroups),
      help: data?.sellableGroupsHint || '估算条件尚未同步，实际可出售数量由服务器核验。',
    },
  ]
})
const sampledAtText = computed(() =>
  result.value?.sampledAt
    ? new Date(result.value.sampledAt).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour12: false,
      })
    : '',
)

let generation = 0
let mounted = true
let inFlight: { request: number; accountId: number; promise: Promise<boolean> } | null = null
let expiryTimer: ReturnType<typeof setTimeout> | undefined
let pollTimer: ReturnType<typeof setTimeout> | undefined
let deadline = 0
const ELIGIBILITY_REFRESH_MS = 60_000
let lastReadAt = -Infinity
let lastResumeAt = -Infinity

function expireIfNeeded() {
  if (mounted && props.active() && deadline > 0 && performance.now() >= deadline) {
    expired.value = true
    emit('ready', false)
  }
}
function canAutoRefresh() {
  return (
    mounted &&
    props.active() &&
    props.accountId &&
    !document.hidden &&
    !props.disabled &&
    (props.autoRefresh || (props.showResources && props.role === '卖家'))
  )
}
function scheduleRefresh() {
  if (pollTimer) clearTimeout(pollTimer)
  if (!canAutoRefresh() || loading.value) return
  const delay = Number.isFinite(lastReadAt)
    ? Math.max(0, lastReadAt + ELIGIBILITY_REFRESH_MS - performance.now())
    : ELIGIBILITY_REFRESH_MS
  pollTimer = setTimeout(() => {
    if (canAutoRefresh()) void refresh(props.role === '买家')
  }, delay)
}
function visibilityChanged() {
  expireIfNeeded()
  resumeRefresh()
}
function resumeRefresh() {
  expireIfNeeded()
  const now = performance.now()
  if (
    canAutoRefresh() &&
    !loading.value &&
    ((Number.isFinite(lastReadAt) && now >= lastReadAt + ELIGIBILITY_REFRESH_MS) ||
      (expired.value && now >= lastResumeAt + ELIGIBILITY_REFRESH_MS))
  ) {
    lastResumeAt = now
    void refresh(true)
  } else scheduleRefresh()
}
function refresh(background = false): Promise<boolean> {
  if (inFlight?.accountId === props.accountId) return inFlight.promise
  const request = ++generation
  const id = props.accountId
  if (pollTimer) clearTimeout(pollTimer)
  if (!background || expired.value || !result.value) {
    if (expiryTimer) clearTimeout(expiryTimer)
    deadline = 0
    expired.value = false
    result.value = null
    emit('ready', false)
  }
  error.value = ''
  if (!id || !mounted || !props.active()) {
    loading.value = false
    return Promise.resolve(false)
  }
  loading.value = true
  const current = () =>
    mounted && props.active() && request === generation && id === props.accountId
  const promise = Promise.resolve().then(async () => {
    try {
      const data = marketData<TradeEligibility>(await props.read(id))
      if (!current()) return false
      if (
        data.accountId !== id ||
        !Array.isArray(data.checks) ||
        !empty.every((row) => data.checks.some((check) => check.key === row.key))
      ) {
        throw new Error('交易条件状态不完整，请刷新重试')
      }
      if (expiryTimer) clearTimeout(expiryTimer)
      deadline = 0
      expired.value = false
      result.value = data
      if (
        typeof data.expiresAt === 'number' &&
        typeof data.serverTime === 'number' &&
        Number.isFinite(data.expiresAt) &&
        Number.isFinite(data.serverTime)
      ) {
        const remaining = Math.max(0, data.expiresAt - data.serverTime)
        deadline = performance.now() + remaining
        expired.value = remaining === 0
        expiryTimer = setTimeout(expireIfNeeded, Math.min(remaining + 1, 2_147_483_647))
      }
      const ready =
        !expired.value && data.ready === true && data.checks.every((row) => row.passed === true)
      emit('ready', ready)
      return ready
    } catch (e) {
      if (current()) {
        error.value = marketError(e)
        result.value = null
        deadline = 0
        if (expiryTimer) clearTimeout(expiryTimer)
        emit('ready', false)
      }
      return false
    } finally {
      if (current()) {
        loading.value = false
        lastReadAt = performance.now()
      }
      if (inFlight?.request === request) inFlight = null
      if (current()) scheduleRefresh()
    }
  })
  inFlight = { request, accountId: id, promise }
  return promise
}

watch([resourceWarning, result, loading], () => {
  emit(
    'resourceWarning',
    props.accountId,
    resourceWarning.value,
    Math.max(0, deadline - performance.now()),
  )
})
watch(
  [() => props.accountId, result, expired, error],
  () => {
    const usable =
      !expired.value && !error.value && result.value?.accountId === props.accountId
        ? result.value
        : null
    emit('eligibility', props.accountId, usable)
  },
  { immediate: true },
)
watch(
  () => props.accountId,
  () => {
    lastReadAt = lastResumeAt = -Infinity
    void refresh()
  },
  { immediate: true, flush: 'sync' },
)
watch(() => [props.autoRefresh, props.disabled, props.showResources], resumeRefresh)
onMounted(() => {
  document.addEventListener('visibilitychange', visibilityChanged)
  scheduleRefresh()
})
onBeforeUnmount(() => {
  mounted = false
  generation++
  deadline = 0
  if (expiryTimer) clearTimeout(expiryTimer)
  if (pollTimer) clearTimeout(pollTimer)
  document.removeEventListener('visibilitychange', visibilityChanged)
  emit('ready', false)
})
function getFailureMessage() {
  if (error.value) return error.value
  if (expired.value) return '交易条件已过期，暂未读取到脚本最新状态，请保持脚本在线后重试。'
  const failures = result.value?.checks.filter((row) => row.passed !== true) ?? []
  return (
    failures.map((row) => row.label + '：' + row.message).join('；') ||
    '交易条件暂未通过，请稍后重试。'
  )
}
defineExpose({ refresh, getFailureMessage })
</script>
<style scoped>
.trade-checks { grid-column: 1 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 6px 14px; min-width: 0; margin: 9px 0 14px; padding: 7px 11px; border: 0; border-radius: 8px; background: var(--market-mint, #e4f8ec); color: var(--market-forest, #173e33); font-size: 11px; line-height: 1.45; }
.check-heading { display: contents; }
.check-title { grid-column: 1; grid-row: 1; display: grid; gap: 1px; min-width: 0; }
.check-title strong { font-size: 11px; font-weight: 650; }
.check-time { font-size: 10px; color: var(--market-muted, #62786c); }
.trade-checks .check-heading .button { grid-column: 3; grid-row: 1; align-self: center; min-height: 30px; padding: 3px 0 3px 6px; border: 0; background: transparent; color: var(--market-jade, #007f58); box-shadow: none; font-size: 11px; line-height: 20px; white-space: nowrap; }
.check-grid { grid-column: 2; grid-row: 1; display: flex; align-items: center; gap: 0; min-width: 0; padding: 0 0 2px; margin: 0; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; list-style: none; }
.check-grid li { flex: 0 0 auto; min-width: 0; padding: 0 11px; border-right: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 12%, transparent); }
.check-grid li:first-child { padding-left: 0; }
.check-grid li:last-child { padding-right: 0; border-right: 0; }
.check-row { display: flex; align-items: baseline; gap: 7px; white-space: nowrap; }
.check-row b { white-space: nowrap; font-size: 10px; font-weight: 550; }
.check-message { display: block; margin: 1px 0 0; color: var(--market-muted, #62786c); font-size: 10px; line-height: 1.45; white-space: nowrap; }
.check-feedback { grid-column: 1 / -1; min-width: 0; overflow-wrap: anywhere; }
.passed { color: var(--market-jade, #007f58); }
.failed, .check-hint { color: #a34337; }
.check-hint, .market-error, .check-loading { margin: 0; font-size: 12px; line-height: 1.6; }
.has-issues { border: 1px solid #ead6bd; background: #fffaf1; }
.has-issues .check-grid { grid-column: 1 / -1; grid-row: 2; flex-wrap: wrap; align-items: start; gap: 8px 14px; padding: 2px 0; overflow: visible; }
.has-issues .check-grid li { padding: 0; border: 0; }
.has-issues .check-grid .check-failed { flex-basis: 100%; padding-top: 7px; border-top: 1px solid #eadfcd; }
.has-issues .check-failed .check-row { white-space: normal; flex-wrap: wrap; }
.has-issues .check-failed .check-message { white-space: normal; overflow-wrap: anywhere; font-size: 12px; line-height: 1.65; color: #895a31; }
.trade-checks button:focus-visible { outline: 2px solid var(--market-jade, #007f58); outline-offset: 3px; border-radius: 4px; }
@media (max-width: 900px) {
  .trade-checks { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 8px; }
  .check-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 8px; }
  .trade-checks .check-heading .button { grid-column: 2; }
  .check-grid { grid-column: 1 / -1; grid-row: 2; }
  .check-grid li { padding: 0 13px; }
}
@media (max-width: 500px) {
  .trade-checks { padding: 7px 9px; margin-bottom: 12px; }
  .check-title { gap: 1px 7px; }
  .check-title strong { font-size: 11px; }
  .check-time { font-size: 10px; }
  .check-grid li { padding: 0 10px; }
}

/* 买家自动/手动核验共用固定轨道，状态变化不推动下方选果区。 */
.trade-checks.buyer-checks { box-sizing: border-box; height: 100px; grid-template-rows: minmax(0, 1fr) 22px; border: 1px solid transparent; }
.buyer-checks.has-issues { border-color: #ead6bd; }
.buyer-checks .check-title { display: grid; align-content: center; gap: 1px; min-height: 0; }
.buyer-checks .check-time { white-space: nowrap; overflow-x: auto; scrollbar-width: thin; }
.buyer-checks .check-grid { grid-column: 2; grid-row: 1; height: 100%; min-height: 0; flex-wrap: nowrap; align-items: stretch; gap: 0; padding: 0 0 2px; overflow: auto hidden; }
.buyer-checks .check-grid li { box-sizing: border-box; display: flex; flex-direction: column; flex: 0 0 180px; min-height: 0; padding: 0 11px; border: 0; border-right: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 12%, transparent); }
.buyer-checks .check-grid li:first-child { padding-left: 0; }
.buyer-checks .check-grid li:last-child { padding-right: 0; border-right: 0; }
.buyer-checks.has-issues .check-grid .check-failed { flex-basis: 180px; padding-top: 0; border-top: 0; }
.buyer-checks .check-grid .check-row { flex: 0 0 auto; flex-wrap: nowrap; white-space: nowrap; }
.buyer-checks .check-grid .check-message { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-width: thin; white-space: normal; overflow-wrap: anywhere; font-size: 10px; line-height: 1.45; }
.buyer-checks .check-feedback { grid-row: 2; height: 100%; min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-width: thin; }
.buyer-checks .check-message:focus-visible, .buyer-checks .check-feedback:focus-visible { outline: 1px solid var(--market-jade, #007f58); outline-offset: -1px; }
@media (max-width: 900px) {
  .trade-checks.buyer-checks { height: 158px; grid-template-rows: 36px minmax(0, 1fr) 38px; }
  .buyer-checks .check-grid { grid-column: 1 / -1; grid-row: 2; }
  .buyer-checks .check-feedback { grid-row: 3; }
}
</style>
