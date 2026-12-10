<template>
  <section v-if="accountId" class="seller-options" :class="{ 'is-expanded': expanded }">
    <div class="seller-settings-heading">
      <h3>出售设置</h3>
      <span v-if="original" class="seller-settings-state" :class="{ enabled: original.enabled }">{{
        original.enabled ? '已开启' : '未开启'
      }}</span>
      <span class="save-state" :class="{ 'save-error': !!error }" role="status" aria-live="polite">{{
        saveStatus
      }}</span>
      <button
        type="button"
        class="button settings-toggle"
        :aria-expanded="expanded"
        :aria-controls="'seller-settings-body-' + accountId"
        :aria-label="expanded ? '收起出售设置' : '展开出售设置'"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : '展开' }}<span aria-hidden="true">{{ expanded ? '⌃' : '⌄' }}</span>
      </button>
    </div>
    <div v-show="expanded" :id="'seller-settings-body-' + accountId" class="seller-settings-body">
      <p v-if="error" class="market-error" role="alert">{{ error }}</p>
      <p v-if="loading">正在读取本角色出售设置…</p>
      <template v-if="draft">
        <label class="seller-option">
          <span>
            <b>开启市场出售</b>
            <small
              >开启后本角色已挂单的水果可被其他玩家查看并购买，交易期间不中断日常挂机。关闭后立即暂停全部出售，重新开启可恢复未售挂单；已确认下单的交割继续完成。</small
            >
          </span>
          <input
            type="checkbox"
            aria-label="开启市场出售"
            v-model="draft.enabled"
            :disabled="busy || disabled || operationsAllowed === false"
          />
        </label>
        <label class="seller-option">
          <span>
            <b>使用密码上架</b>
            <small>推荐开启。每次密码上架消耗 1 勾玉 / 组（4 位数字密码保护）。</small>
          </span>
          <input
            type="checkbox"
            aria-label="使用密码上架"
            v-model="draft.usePassword"
            :disabled="busy || disabled || operationsAllowed === false"
          />
        </label>
        <p v-if="!draft.usePassword" class="seller-risk">
          ⚠ 关闭密码上架后，其他玩家也可截单购买，可能造成您的水果直接被金币购走，无法获得果贸币。产生损失请自行承担，请谨慎关闭！
        </p>
        <label v-if="draft.usePassword" class="seller-option">
          <span>
            <b>密码价格下限</b>
            <small
              >单价达到此数才使用密码；填 0 表示所有订单都使用密码。例如填 3：每组 3 果贸币及以上用密码，2 果贸币不用。</small
            >
          </span>
          <input
            aria-label="密码价格下限"
            type="number"
            min="0"
            max="50000000000"
            step="1"
            v-model.number="draft.passwordMinPrice"
            :disabled="busy || disabled || operationsAllowed === false"
          />
        </label>
        <p v-if="draft.usePassword && draft.passwordMinPrice > 0" class="seller-risk">
          ⚠ 低于下限的订单不用密码，可能被其他玩家截单购买，请自行权衡。
        </p>
        <label class="seller-option">
          <span>
            <b>购买上架次数</b>
            <small
              >开启后自动消耗勾玉补充每日上架次数，按奇幻果园阶梯单价扣勾玉（每 5 次升一档：1/2/4/7/15/30/60/120 勾玉）。达到每日上限后停止，每天 0 点重置。</small
            >
          </span>
          <input
            type="checkbox"
            aria-label="购买上架次数"
            v-model="draft.buyPutEnabled"
            :disabled="busy || disabled || operationsAllowed === false"
          />
        </label>
        <label v-if="draft.buyPutEnabled" class="seller-option">
          <span>
            每日最多购买次数
            <small>填 0 表示不购买额外次数。</small>
          </span>
          <input
            aria-label="每日最多购买次数"
            type="number"
            min="0"
            max="10000"
            step="1"
            v-model.number="draft.buyPutDailyLimit"
            :disabled="busy || disabled || operationsAllowed === false"
          />
        </label>
        <label v-if="risk" class="risk-ack">
          <input
            type="checkbox"
            aria-label="我已了解无密码上架风险"
            v-model="riskAccepted"
            :disabled="busy || disabled || operationsAllowed === false"
          />
          我已了解不用密码的订单可能被其他玩家截单，并愿意承担损失。
        </label>
        <p v-if="dirty && !valid" class="muted">
          请输入有效整数：密码价格下限为 0–50000000000，每日最多购买次数为 0–10000。
        </p>
        <p v-else-if="dirty && risk && !riskAccepted" class="muted">
          请先勾选无密码上架风险确认，随后会自动保存。
        </p>
        <p v-else-if="dirty && operationsAllowed === false" class="muted">
          果市操作暂未开放，修改未保存；可撤销修改或重新读取。
        </p>
        <p v-else-if="dirty && !error" class="muted">
          正在自动保存设置，完成后即可切换角色和发布卖单。
        </p>
        <p v-else-if="!draft.enabled && !error" class="muted">
          市场出售已关闭，开启后会自动保存，再发布卖单。
        </p>
      </template>
      <div class="seller-buttons">
        <button
          v-if="dirty && !saveBlocked"
          type="button"
          class="button"
          :disabled="busy || disabled"
          @click="restore"
        >
          撤销未保存修改
        </button>
        <button type="button" class="button" :disabled="loading || busy || disabled" @click="load">
          重新读取
        </button>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { marketData, marketError } from '../utils/flowerMarket'
import type { MarketClient, SellerMarketSettings } from '../utils/flowerQuote'

const props = defineProps<{
  accountId: number
  api: MarketClient
  active: () => boolean
  disabled?: boolean
  operationsAllowed?: boolean
}>()
const emit = defineEmits<{
  state: [value: SellerMarketSettings | null]
  dirty: [value: boolean]
  saved: []
}>()

const draft = ref<SellerMarketSettings | null>(null)
const original = ref<SellerMarketSettings | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
let generation = 0
let alive = true
let saveTimer: ReturnType<typeof setTimeout> | undefined
let inFlight: Promise<boolean> | null = null
const saveBlocked = ref(false)
const savedOnce = ref(false)
const riskAccepted = ref(false)

const risk = computed(
  () => !!draft.value && draft.value.enabled && (!draft.value.usePassword || draft.value.passwordMinPrice > 0),
)
watch(
  () => [draft.value?.usePassword, draft.value?.passwordMinPrice],
  (next, previous) => {
    if (next.some((value, index) => value !== previous[index])) riskAccepted.value = false
  },
  { flush: 'sync' },
)
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(original.value))
const expanded = ref(true)
const valid = computed(
  () =>
    !!draft.value &&
    Number.isSafeInteger(draft.value.passwordMinPrice) &&
    draft.value.passwordMinPrice >= 0 &&
    draft.value.passwordMinPrice <= 50_000_000_000 &&
    Number.isSafeInteger(draft.value.buyPutDailyLimit) &&
    draft.value.buyPutDailyLimit >= 0 &&
    draft.value.buyPutDailyLimit <= 10000,
)
const saveStatus = computed(() =>
  loading.value
    ? '读取中…'
    : busy.value
      ? '自动保存中…'
      : error.value
        ? '读取或保存失败，请核对'
        : dirty.value
          ? props.operationsAllowed === false
            ? '果市操作未开放，修改未保存'
            : !valid.value
              ? '数值有误，未保存'
              : risk.value && !riskAccepted.value
                ? '待确认风险'
                : '等待自动保存…'
          : savedOnce.value
            ? '已自动保存'
            : '修改后自动保存',
)
watch([dirty, original, busy, saveBlocked], () => {
  const pending = dirty.value || busy.value || saveBlocked.value
  emit('dirty', pending)
  emit('state', pending ? null : original.value)
})

function accept(value: SellerMarketSettings) {
  if (
    !value ||
    value.accountId !== props.accountId ||
    typeof value.enabled !== 'boolean' ||
    typeof value.usePassword !== 'boolean' ||
    typeof value.buyPutEnabled !== 'boolean' ||
    !Number.isSafeInteger(value.version) ||
    value.version < 0 ||
    !Number.isSafeInteger(value.passwordMinPrice) ||
    value.passwordMinPrice < 0 ||
    value.passwordMinPrice > 50_000_000_000 ||
    !Number.isSafeInteger(value.buyPutDailyLimit) ||
    value.buyPutDailyLimit < 0 ||
    value.buyPutDailyLimit > 10000
  ) {
    throw new Error('出售设置返回异常，请重新读取')
  }
  original.value = { ...value }
  draft.value = { ...value }
  emit('state', original.value)
}
function stopSaveTimer() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = undefined
}
function restore() {
  if (busy.value || saveBlocked.value) return
  stopSaveTimer()
  draft.value = original.value ? { ...original.value } : null
  error.value = ''
}
async function load() {
  if (busy.value) return
  stopSaveTimer()
  const current = ++generation
  const id = props.accountId
  draft.value = null
  original.value = null
  error.value = ''
  riskAccepted.value = false
  savedOnce.value = false
  emit('state', null)
  if (!id || !props.active()) return
  loading.value = true
  try {
    const value = marketData<SellerMarketSettings>(
      await props.api.get(`/api/flower-market/seller-settings/${id}`, { handleErrorLocally: true }),
    )
    if (alive && props.active() && current === generation && id === props.accountId) {
      accept(value)
      saveBlocked.value = false
    }
  } catch (e) {
    if (alive && props.active() && current === generation) error.value = marketError(e)
  } finally {
    if (alive && current === generation) loading.value = false
  }
}
function save(): Promise<boolean> {
  if (inFlight) return inFlight
  if (
    !alive ||
    loading.value ||
    props.disabled ||
    props.operationsAllowed === false ||
    saveBlocked.value ||
    (risk.value && !riskAccepted.value) ||
    !valid.value ||
    !dirty.value ||
    !draft.value ||
    !props.active()
  ) {
    return Promise.resolve(false)
  }
  stopSaveTimer()
  const current = generation
  const id = props.accountId
  const body = { ...draft.value, ackUnprotectedRisk: risk.value && riskAccepted.value }
  const isCurrent = () =>
    alive && props.active() && current === generation && id === props.accountId
  busy.value = true
  error.value = ''
  const promise = Promise.resolve().then(async () => {
    try {
      if (!isCurrent() || props.disabled || props.operationsAllowed === false) return false
      const value = marketData<SellerMarketSettings>(
        await props.api.put(`/api/flower-market/seller-settings/${id}`, body, {
          handleErrorLocally: true,
        }),
      )
      if (!isCurrent()) return false
      accept(value)
      savedOnce.value = true
      emit('saved')
      return true
    } catch (e) {
      if (isCurrent()) {
        saveBlocked.value = true
        error.value = marketError(e) + '；自动保存已暂停，请重新读取核对实际设置。'
      }
      return false
    } finally {
      if (isCurrent()) busy.value = false
      if (inFlight === promise) inFlight = null
    }
  })
  inFlight = promise
  return promise
}
function scheduleSave() {
  stopSaveTimer()
  if (
    !alive ||
    !dirty.value ||
    busy.value ||
    loading.value ||
    props.disabled ||
    props.operationsAllowed === false ||
    saveBlocked.value ||
    !valid.value ||
    (risk.value && !riskAccepted.value)
  ) {
    return
  }
  saveTimer = setTimeout(() => {
    void save()
  }, 600)
}
async function flush(): Promise<'saved' | 'draft' | 'error'> {
  stopSaveTimer()
  if (inFlight) return (await inFlight) ? 'saved' : 'error'
  if (saveBlocked.value || error.value) return 'error'
  if (!dirty.value) return 'saved'
  if (
    !valid.value ||
    (risk.value && !riskAccepted.value) ||
    props.disabled ||
    props.operationsAllowed === false
  ) {
    return 'draft'
  }
  return (await save()) ? 'saved' : 'error'
}
watch(() => [JSON.stringify(draft.value), riskAccepted.value, props.disabled, props.operationsAllowed], scheduleSave)
watch(
  () => props.accountId,
  () => {
    generation++
    busy.value = false
    inFlight = null
    saveBlocked.value = false
    expanded.value = true
    void load()
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  alive = false
  generation++
  stopSaveTimer()
})
defineExpose({ flush })
</script>
<style scoped>
.seller-options { grid-column: 1 / -1; width: 100%; min-width: 0; margin: 18px 0 0; padding: 15px 0 3px; border: 0; border-top: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 13%, transparent); border-radius: 0; color: var(--market-forest, #173e33); background: transparent; font-size: 13px; line-height: 1.5; }
.seller-settings-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 9px; min-width: 0; }
.seller-options h3 { flex-shrink: 0; margin: 0; font-size: 15px; line-height: 1.5; font-weight: 650; }
.seller-settings-state { padding: 2px 6px; border-radius: 5px; background: #f6eddc; color: #8a641f; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.seller-settings-state.enabled { background: var(--market-mint, #e4f8ec); color: var(--market-jade, #007f58); }
.save-state { color: var(--market-muted, #62786c); font-size: 11px; overflow-wrap: anywhere; }
.save-state.save-error { color: var(--market-seal, #b84061); }
.seller-options .seller-settings-heading .settings-toggle { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; min-height: 31px; padding: 4px 0 4px 8px; border: 0; background: transparent; box-shadow: none; color: var(--market-jade, #007f58); }
.seller-settings-heading .settings-toggle span { font-size: 14px; line-height: 1; }
.is-expanded .seller-settings-heading { padding-bottom: 9px; }
.seller-options .seller-option { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); }
.seller-option span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.seller-option b { font-size: 13px; font-weight: 600; }
.seller-option small { display: block; max-width: 72ch; margin-top: 4px; color: var(--market-muted, #62786c); font-size: 12px; font-weight: 400; line-height: 1.65; }
.seller-options .seller-option input[type=checkbox] { flex: none; width: 18px; height: 18px; margin: 0 1px 0 0; padding: 0; accent-color: var(--market-jade, #007f58); cursor: pointer; }
.seller-options .seller-option input[type=number] { flex: none; width: 100px; min-width: 0; min-height: 38px; margin: 0; padding: 7px 9px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 18%, transparent); border-radius: 9px; background: var(--market-paper, #fcfffd); color: var(--market-forest, #173e33); font-size: 14px; line-height: 22px; font-variant-numeric: tabular-nums; text-align: right; }
.seller-options .seller-risk { margin: 9px 0 4px; padding: 8px 10px; border-left: 2px solid #ba8c3d; border-radius: 0 7px 7px 0; background: #fff7e8; color: #855b1d; font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.seller-options .risk-ack { display: flex; align-items: flex-start; gap: 9px; margin: 12px 0; font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.risk-ack input { width: 18px!important; height: 18px; padding: 0; margin: 2px 0 0; flex: none; accent-color: var(--market-jade, #007f58); }
.seller-buttons { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.seller-options .seller-buttons .button, .seller-options .seller-settings-heading .button { min-height: 33px; padding: 5px 11px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 8px; background: var(--market-paper, #fcfffd); box-shadow: none; color: var(--market-jade, #007f58); font-size: 12px; line-height: 20px; white-space: normal; }
.seller-options .seller-settings-heading .settings-toggle { padding-right: 0; border: 0; background: transparent; }
.seller-options .muted, .seller-options .market-error { margin: 9px 0 0; font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.seller-options .muted { color: var(--market-muted, #62786c); }
.seller-options :is(button, input):focus-visible { outline: 2px solid var(--market-jade, #007f58); outline-offset: 3px; }
.seller-options :is(button, input):disabled { cursor: not-allowed; opacity: .5; }
@media (max-width: 500px) {
  .seller-options { margin-top: 16px; padding-top: 13px; }
  .seller-options h3 { font-size: 14px; }
  .seller-settings-heading { gap: 5px 7px; }
  .seller-options .seller-option { gap: 12px; padding: 10px 0; }
  .seller-options .seller-option input[type=number] { width: 83px; font-size: 13px; }
  .seller-option small { font-size: 12px; }
  .save-state { font-size: 10px; }
  .seller-options .seller-buttons .button { padding: 5px 9px; }
}
</style>
