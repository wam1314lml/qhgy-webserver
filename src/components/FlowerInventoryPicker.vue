<template>
  <div class="flower-inventory-picker" :aria-busy="loading">
    <div class="inventory-heading">
      <strong>选择库存水果</strong>
      <button type="button" class="button" :disabled="!accountId || loading || disabled" @click="refresh()">
        刷新库存
      </button>
    </div>
    <div v-if="inventory" class="inventory-filters">
      <input
        v-model="search"
        type="search"
        aria-label="筛选库存水果"
        placeholder="搜索库存水果名或编号（可不填）"
        :disabled="disabled"
      />
      <select v-model="sort" aria-label="库存排序" :disabled="disabled">
        <option value="count">按库存</option>
        <option value="quality">按品质</option>
        <option value="name">按水果名</option>
      </select>
      <button type="button" class="button" :disabled="disabled" @click="descending = !descending">
        {{ descending ? '高 → 低' : '低 → 高' }}
      </button>
    </div>
    <div v-if="inventory" class="inventory-origin-filters" role="group" aria-label="库存水果来源">
      <span>来源</span>
      <button
        type="button"
        class="inventory-origin-filter"
        :aria-pressed="origin === ''"
        :disabled="disabled"
        @click="origin = ''"
      >
        全部
      </button>
      <button
        v-for="item in FRUIT_ORIGINS"
        :key="item.value"
        type="button"
        class="inventory-origin-filter"
        :aria-pressed="origin === item.value"
        :disabled="disabled"
        @click="origin = item.value"
      >
        {{ item.label }}
      </button>
      <button
        v-if="origin || quality || search.trim() || cultivatedOnly"
        type="button"
        class="inventory-clear-filters"
        :disabled="disabled"
        @click="clearFilters"
      >
        清除筛选
      </button>
    </div>
    <div v-if="inventory" class="inventory-origin-filters" role="group" aria-label="库存水果品质">
      <span>品质</span>
      <button
        type="button"
        class="inventory-origin-filter"
        :aria-pressed="quality === 0"
        :disabled="disabled"
        @click="quality = 0"
      >
        全部
      </button>
      <button
        v-for="item in FRUIT_QUALITIES"
        :key="item.value"
        type="button"
        class="inventory-origin-filter"
        :class="'quality-' + item.value"
        :aria-pressed="quality === item.value"
        :disabled="disabled"
        @click="quality = item.value"
      >
        {{ item.label }}
      </button>
    </div>
    <div v-if="inventory" class="inventory-origin-filters" role="group" aria-label="库存水果培育状态">
      <span>培育</span>
      <button
        type="button"
        class="inventory-origin-filter"
        :aria-pressed="!cultivatedOnly"
        :disabled="disabled"
        @click="cultivatedOnly = false"
      >
        全部
      </button>
      <button
        type="button"
        class="inventory-origin-filter"
        :aria-pressed="cultivatedOnly"
        :disabled="disabled || !cultivationReady"
        @click="cultivatedOnly = true"
      >
        已培育
      </button>
    </div>
    <p v-if="!accountId" class="muted">选择卖家果园后自动读取水果库存。</p>
    <p v-else-if="loading" role="status" class="muted">正在读取卖家库存…</p>
    <p v-else-if="error" role="alert" class="market-error">{{ error }}</p>
    <template v-else-if="inventory">
      <p v-if="!cultivationReady" class="muted" role="status">
        培育数据尚未同步，请刷新库存或切换全部。
      </p>
      <p v-else-if="cultivatedOnly" class="muted">仅显示已培育且有库存的水果，已选果种保持不变。</p>
      <div v-if="multiple" class="inventory-actions">
        <span>已选 {{ selectedIds?.length || 0 }} / {{ selectionLimit }} 种 · 当前筛选 {{ flowers.length }} 种</span>
        <button
          type="button"
          class="button"
          :disabled="disabled || !selectableFlowers.length"
          @click="selectFiltered"
        >
          全选筛选结果
        </button>
        <button
          type="button"
          class="button"
          :disabled="disabled || !selectedIds?.length"
          @click="emit('update:selectedIds', [])"
        >
          清空选择
        </button>
      </div>
      <div
        v-if="flowers.length"
        class="inventory-list"
        :role="multiple ? 'group' : 'radiogroup'"
        aria-label="选择出售水果"
      >
        <label
          v-for="flower in flowers"
          :key="flower.id"
          class="inventory-row"
          :class="{ selected: isSelected(flower.id), unavailable: !selectable(flower) }"
        >
          <input
            :type="multiple ? 'checkbox' : 'radio'"
            name="sell-inventory-flower"
            :aria-label="displayName(flower) + ' #' + flower.id"
            :value="flower.id"
            :checked="isSelected(flower.id)"
            :disabled="
              disabled ||
              (!selectable(flower) && !isSelected(flower.id)) ||
              (multiple && !isSelected(flower.id) && (selectedIds?.length || 0) >= selectionLimit)
            "
            @change="choose(flower)"
          />
          <FruitImage :fruit-id="flower.id" :size="32" />
          <span class="inventory-description">
            <span class="inventory-name-line">
              <b>{{ displayName(flower) }}</b>
              <span
                v-if="flowerQuality(flower)"
                class="inventory-quality-tag"
                :class="'quality-' + flowerQuality(flower)"
                >{{ fruitQualityLabel(flowerQuality(flower)) }}</span
              >
            </span>
            <small>
              库存 {{ flower.count ?? '—' }} 个 · 最多可挂 {{ flower.maxGroups ?? '—' }} 组
              <span v-if="flower.saved && flower.count == null">（已保存果种，当前库存未同步）</span>
              <span v-else-if="(flower.maxGroups ?? 0) < 1">（不足一组）</span>
            </small>
          </span>
          <small class="inventory-id">#{{ flower.id }}</small>
        </label>
      </div>
      <p v-else-if="!cultivatedOnly || cultivationReady" class="muted">
        {{ origin || quality || search.trim() || cultivatedOnly ? '没有匹配的库存水果。' : '当前果园暂无水果库存。' }}
      </p>
      <p class="inventory-note muted">
        每组 {{ inventory.groupSize }} 个，每种最多 {{ inventory.maxGroups }} 组{{
          multiple ? '，一次最多选择 ' + selectionLimit + ' 种' : ''
        }}。库存更新于 {{ snapshotTime }}；库存以脚本上报为准，获取报价时会核验最新库存。
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import FruitImage from './FruitImage.vue'
import {
  FRUIT_ORIGINS,
  FRUIT_QUALITIES,
  fruitCatalogMetadata,
  fruitNameByChannel,
  fruitQualityLabel,
  matchesFruitOrigin,
  type FruitOriginFilter,
} from '../utils/fruitCatalog'
import {
  marketData,
  marketError,
  marketCultivatedIds,
  type MarketFlower,
  type MarketInventory,
} from '../utils/flowerMarket'

const props = defineProps<{
  accountId: number
  platform?: number
  modelValue?: MarketFlower | null
  multiple?: boolean
  selectedIds?: number[]
  initialSelectedIds?: number[]
  savedFlowers?: { id: number; name: string }[]
  allowUnavailable?: boolean
  selectionLimit?: number
  disabled?: boolean
  read: (accountId: number) => Promise<any>
  active: () => boolean
}>()
const emit = defineEmits<{
  'update:modelValue': [value: MarketFlower | null]
  'update:selectedIds': [value: number[]]
  loaded: [value: MarketInventory | null]
}>()

const selectionLimit = computed(() => props.selectionLimit ?? 100)
type Choice = {
  id: number
  name: string
  count: number | null
  maxGroups: number | null
  quality: number
  saved?: boolean
}
const available = computed<Choice[]>(() => {
  const rows: Choice[] = [...(inventory.value?.flowers ?? [])]
  for (const flower of props.savedFlowers ?? []) {
    if (!rows.some((row) => row.id === flower.id)) {
      rows.push({ ...flower, count: null, maxGroups: null, quality: 0, saved: true })
    }
  }
  return rows
})
function displayName(flower: Choice) {
  const raw = flower.name?.trim()
  if (raw && !/^(水果|花卉)\s*#\d+$/.test(raw)) return raw
  return fruitNameByChannel(flower.id, props.platform)
}
const isSelected = (id: number) =>
  props.multiple ? !!props.selectedIds?.includes(id) : props.modelValue?.id === id
const selectable = (flower: Choice) =>
  (props.multiple && props.allowUnavailable) || (flower.maxGroups ?? 0) >= 1
const selectableFlowers = computed(() => flowers.value.filter(selectable))
function choose(flower: Choice) {
  if (props.disabled || (!selectable(flower) && !isSelected(flower.id))) return
  if (!props.multiple) {
    if (flower.count != null && flower.maxGroups != null) {
      emit('update:modelValue', flower as MarketFlower)
    }
    return
  }
  const ids = props.selectedIds ?? []
  emit(
    'update:selectedIds',
    ids.includes(flower.id)
      ? ids.filter((id) => id !== flower.id)
      : [...ids, flower.id].slice(0, selectionLimit.value),
  )
}
function selectFiltered() {
  if (!props.disabled) {
    emit(
      'update:selectedIds',
      [...new Set([...(props.selectedIds ?? []), ...selectableFlowers.value.map((row) => row.id)])].slice(
        0,
        selectionLimit.value,
      ),
    )
  }
}

const inventory = ref<MarketInventory | null>(null)
const loading = ref(false)
const error = ref('')
const search = ref('')
const sort = ref('count')
const descending = ref(true)
const origin = ref<FruitOriginFilter>('')
const quality = ref(0)
const cultivatedOnly = ref(false)
const cultivatedIds = computed(() => marketCultivatedIds(inventory.value))
const cultivationReady = computed(() => inventory.value !== null && cultivatedIds.value !== null)
function flowerQuality(flower: { id: number; quality?: number }): number | null {
  const reported = Number(flower.quality)
  if (Number.isInteger(reported) && reported >= 1 && reported <= 5) return reported
  return fruitCatalogMetadata(flower.id).quality
}
function clearFilters() {
  origin.value = ''
  quality.value = 0
  search.value = ''
  cultivatedOnly.value = false
}
let generation = 0
let alive = true
const flowers = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return available.value
    .filter(
      (flower) =>
        matchesFruitOrigin(flower.id, origin.value) &&
        (!quality.value || flowerQuality(flower) === quality.value) &&
        (!cultivatedOnly.value ||
          (cultivationReady.value &&
            cultivatedIds.value!.has(flower.id) &&
            (flower.count ?? 0) > 0)) &&
        (displayName(flower) + ' ' + flower.id).toLocaleLowerCase().includes(query),
    )
    .sort(
      (a, b) =>
        (descending.value ? -1 : 1) *
          (sort.value === 'name'
            ? displayName(a).localeCompare(displayName(b), 'zh-CN')
            : sort.value === 'quality'
              ? (flowerQuality(a) ?? 0) - (flowerQuality(b) ?? 0) ||
                (a.count ?? -1) - (b.count ?? -1)
              : (a.count ?? -1) - (b.count ?? -1)) || a.id - b.id,
    )
})
const snapshotTime = computed(() =>
  inventory.value
    ? new Date(inventory.value.snapshotAt).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour12: false,
      })
    : '—',
)

async function refresh(preserveInitial = false) {
  const request = ++generation
  const accountId = props.accountId
  inventory.value = null
  error.value = ''
  emit('update:modelValue', null)
  if (!preserveInitial) emit('update:selectedIds', [])
  emit('loaded', null)
  loading.value = false
  if (!accountId || !props.active()) return
  loading.value = true
  const current = () =>
    alive && props.active() && request === generation && props.accountId === accountId
  try {
    const data = marketData<MarketInventory>(await props.read(accountId))
    if (!current()) return
    if (data.accountId !== accountId || !Array.isArray(data.flowers)) {
      throw new Error('库存账号不匹配，请重新读取')
    }
    inventory.value = data
    emit('loaded', data)
  } catch (cause) {
    if (current()) error.value = marketError(cause)
  } finally {
    if (current()) loading.value = false
  }
}

watch(
  () => props.accountId,
  (_id, previous) => {
    clearFilters()
    void refresh(previous === undefined && !!props.initialSelectedIds?.length)
  },
  { immediate: true, flush: 'sync' },
)
onBeforeUnmount(() => {
  alive = false
  generation++
  emit('update:modelValue', null)
  emit('update:selectedIds', [])
  emit('loaded', null)
})
</script>

<style scoped>
.flower-inventory-picker { grid-column: 1 / -1; min-width: 0; color: var(--market-forest, #173e33); font-size: 13px; }
.inventory-heading, .inventory-filters { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.inventory-heading { justify-content: space-between; }
.inventory-heading strong { font-size: 14px; font-weight: 650; }
.flower-inventory-picker .button { min-height: 34px; padding: 6px 11px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 8px; color: var(--market-jade, #007f58); background: var(--market-paper, #fcfffd); box-shadow: none; font-size: 12px; line-height: 1.5; }
.flower-inventory-picker .inventory-filters input { flex: 1; min-width: 0; min-height: 40px; margin: 0; padding: 9px 12px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 19%, transparent); border-radius: 9px; background: var(--market-paper, #fcfffd); color: var(--market-forest, #173e33); font: inherit; }
.flower-inventory-picker .inventory-filters input::placeholder { color: var(--market-muted, #62786c); }
.flower-inventory-picker .inventory-filters select { width: auto; min-width: 0; min-height: 38px; padding: 6px 25px 6px 9px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 8px; background: var(--market-paper, #fcfffd); font: inherit; font-size: 12px; }
.inventory-filters .button { min-height: 38px; white-space: nowrap; }
.inventory-origin-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin: 0 0 11px; font-size: 12px; color: var(--market-muted, #62786c); }
.inventory-origin-filters > span { margin-right: 5px; font-size: 11px; }
.inventory-origin-filter { min-height: 29px; padding: 4px 10px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; line-height: 1.5; cursor: pointer; transition: background-color .14s, color .14s; }
.quality-1 { --quality-color: #48752d; --quality-bg: #edf5e5; }
.quality-2 { --quality-color: #226d99; --quality-bg: #eaf3fb; }
.quality-3 { --quality-color: #765299; --quality-bg: #f2edf9; }
.quality-4 { --quality-color: #966313; --quality-bg: #fff3de; }
.quality-5 { --quality-color: #ad3f67; --quality-bg: #f9edf3; }
.inventory-origin-filter[class*="quality-"]:not([aria-pressed="true"]) { color: var(--quality-color, inherit); }
.inventory-origin-filter[aria-pressed="true"] { background: var(--market-forest, #173e33); color: var(--market-paper, #fcfffd); font-weight: 600; }
.inventory-origin-filter:hover:not([aria-pressed="true"]):not(:disabled) { background: var(--market-mint, #e4f8ec); }
.inventory-clear-filters { margin-left: auto; border: 0; padding: 4px 0 4px 5px; background: none; color: var(--market-jade, #007f58); font: inherit; cursor: pointer; }
.inventory-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 0 0 10px; }
.inventory-actions > span { margin-right: auto; color: var(--market-muted, #62786c); font-size: 12px; font-variant-numeric: tabular-nums; }
.inventory-actions .button { min-height: 31px; padding: 4px 8px; font-size: 11px; }
.inventory-list { max-height: 320px; overflow-y: auto; overscroll-behavior-y: contain; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 10px; background: var(--market-paper, #fcfffd); scrollbar-width: thin; }
.flower-inventory-picker .inventory-row { display: flex; align-items: center; gap: 12px; min-height: 70px; padding: 11px 13px; border-bottom: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); cursor: pointer; transition: background-color .14s; }
.inventory-row:last-child { border-bottom: 0; }
.inventory-row:hover:not(.unavailable) { background: color-mix(in srgb, var(--market-mint, #e4f8ec) 50%, var(--market-paper, #fcfffd)); }
.inventory-row.selected { background: var(--market-mint, #e4f8ec); box-shadow: inset 3px 0 0 var(--market-jade, #007f58); }
.inventory-row.unavailable { opacity: .6; cursor: default; }
.flower-inventory-picker .inventory-row input { width: 17px; height: 17px; flex: 0 0 17px; padding: 0; margin: 0; accent-color: var(--market-jade, #007f58); }
.inventory-description { display: grid; gap: 3px; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.inventory-name-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.inventory-description b { font-size: 14px; font-weight: 600; }
.inventory-quality-tag { padding: 0 6px; border-radius: 4px; background: var(--quality-bg, #edf3ee); color: var(--quality-color, #667e6e); font-size: 11px; font-weight: 600; line-height: 1.5; }
.inventory-description small, .inventory-id { color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.5; }
.inventory-id { flex: 0 0 auto; font-size: 11px; }
.inventory-note { margin: 10px 0 0; color: var(--market-muted, #62786c); font-size: 11px; line-height: 1.65; overflow-wrap: anywhere; }
.flower-inventory-picker :is(button, input, select):focus-visible { outline: 2px solid var(--market-jade, #007f58); outline-offset: 3px; }
.flower-inventory-picker :is(button, input, select):disabled { cursor: not-allowed; opacity: .5; }
@media (max-width: 480px) {
  .inventory-heading, .inventory-filters { gap: 7px; margin-bottom: 10px; }
  .inventory-heading strong { font-size: 13px; }
  .inventory-filters { flex-wrap: wrap; }
  .flower-inventory-picker .inventory-filters input { flex-basis: 100%; font-size: 13px; }
  .flower-inventory-picker .inventory-filters select { flex: 1; width: 0; }
  .inventory-origin-filter { padding: 4px 8px; font-size: 11px; }
  .inventory-actions { gap: 5px; }
  .inventory-actions > span { flex-basis: 100%; margin-bottom: 2px; }
  .inventory-actions .button { min-height: 32px; font-size: 12px; }
  .flower-inventory-picker .inventory-row { min-height: 68px; gap: 9px; padding: 10px; flex-wrap: wrap; }
  .inventory-description b { font-size: 13px; }
  .inventory-description small { font-size: 11px; }
  .inventory-id { flex-basis: 100%; padding-left: 67px; margin-top: -7px; font-size: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .inventory-origin-filter, .inventory-row { transition: none; }
}
</style>
