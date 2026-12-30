<template>
  <a-modal
    :open="open"
    :title="editingRule ? '编辑水果价格规则' : '添加水果价格规则'"
    :footer="null"
    :width="760"
    centered
    :closable="!saving"
    :keyboard="!saving"
    :mask-closable="false"
    class="flower-market-surface sell-rule-modal"
    @cancel="emit('close')"
  >
    <div class="rule-modal-body">
      <section class="rule-price-bar">
        <div class="rule-price-inputs">
          <label class="rule-field rule-name-field">
            <span>规则名称（可选）</span>
            <input
              v-model="ruleName"
              type="text"
              maxlength="40"
              placeholder="如：日常水果、红品高价、低价清仓"
              :disabled="saving"
            />
          </label>
          <label class="rule-field rule-coin-field">
            <span>统一单价（果贸币 / 组）</span>
            <div class="coin-input-shell">
              <input
                v-model.number="basePrice"
                type="number"
                inputmode="numeric"
                :min="MIN_LISTING_UNIT_PRICE"
                max="50000000000"
                step="1"
                aria-label="统一每组果贸币单价"
                :disabled="saving"
              />
              <span>果贸币/组</span>
            </div>
          </label>
        </div>
        <div class="price-presets" role="group" aria-label="快捷价格">
          <span class="preset-label">快捷定价</span>
          <button
            v-for="p in PRICE_PRESETS"
            :key="p"
            type="button"
            class="preset-chip"
            :aria-pressed="basePrice === p"
            :disabled="saving"
            @click="basePrice = p"
          >
            {{ p }} 果贸币
          </button>
          <label
            class="move-conflict-toggle"
            title="开启后勾选已被生效角色重叠的其他规则占用的水果时，会自动将其移入本规则"
          >
            <input v-model="allowReassign" type="checkbox" :disabled="saving" />
            <span>允许从其他规则移入</span>
          </label>
        </div>

        <div v-if="accounts.length > 1" class="rule-scope-box">
          <div class="rule-scope-head">
            <span class="preset-label">生效角色</span>
            <div class="scope-mode-pills" role="radiogroup" aria-label="规则生效角色范围">
              <button
                type="button"
                class="preset-chip"
                :aria-pressed="ruleScopeMode === 'all'"
                :disabled="saving"
                @click="ruleScopeMode = 'all'"
              >
                配置内全部角色
              </button>
              <button
                type="button"
                class="preset-chip"
                :aria-pressed="ruleScopeMode === 'custom'"
                :disabled="saving"
                @click="ruleScopeMode = 'custom'"
              >
                仅指定角色<template v-if="ruleScopeMode === 'custom' && ruleAccountIds.length">
                  ({{ ruleAccountIds.length }})</template
                >
              </button>
            </div>
            <div v-if="ruleScopeMode === 'custom'" class="scope-quick-btns">
              <button
                type="button"
                class="scope-link-btn"
                :disabled="saving"
                @click="ruleAccountIds = accounts.map((a) => a.id)"
              >
                全选
              </button>
              <button
                type="button"
                class="scope-link-btn"
                :disabled="saving"
                @click="ruleAccountIds = []"
              >
                清空
              </button>
            </div>
          </div>
          <div v-if="ruleScopeMode === 'custom'" class="rule-role-chips">
            <button
              v-for="acc in accounts"
              :key="acc.id"
              type="button"
              class="role-chip"
              :aria-pressed="ruleAccountIds.includes(acc.id)"
              :disabled="saving"
              @click="toggleRuleAccount(acc.id)"
            >
              <span class="role-ch-dot" :class="'tone-' + channelBadge(acc.platform).tone">{{
                channelBadge(acc.platform).text
              }}</span>
              <span>{{ acc.label }}</span>
              <small>{{ acc.serverId }}</small>
            </button>
            <p v-if="!ruleAccountIds.length" class="role-empty-hint">
              请至少勾选 1 个角色，或切回「配置内全部角色」。
            </p>
          </div>
        </div>
      </section>

      <section class="rule-picker-bar">
        <div class="picker-source-row">
          <div class="source-tabs" role="tablist" aria-label="选果范围">
            <button
              type="button"
              role="tab"
              :aria-selected="sourceMode === 'stock'"
              class="source-tab"
              @click="
                sourceMode = 'stock';
                page = 1;
              "
            >
              全号有货果 <em>{{ stockFlowersCount }}</em>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="sourceMode === 'all'"
              class="source-tab"
              @click="
                sourceMode = 'all';
                page = 1;
              "
            >
              全部水果 <em>{{ universe.length }}</em>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="sourceMode === 'selected'"
              class="source-tab"
              @click="
                sourceMode = 'selected';
                page = 1;
              "
            >
              已选 <em>{{ selectedList.length }}</em>
            </button>
          </div>
          <div class="picker-search-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              v-model="search"
              type="search"
              aria-label="搜索水果名或编号"
              placeholder="搜水果名或编号…"
              @input="page = 1"
            />
          </div>
        </div>

        <div class="picker-filter-row">
          <div class="filter-group" role="group" aria-label="按品质筛选">
            <button
              type="button"
              class="filter-pill"
              :aria-pressed="quality === 0"
              @click="
                quality = 0;
                page = 1;
              "
            >
              全部品质
            </button>
            <button
              v-for="q in FRUIT_QUALITIES"
              :key="q.value"
              type="button"
              class="filter-pill"
              :class="'q-' + q.value"
              :aria-pressed="quality === q.value"
              @click="
                quality = q.value;
                page = 1;
              "
            >
              {{ q.label }}
            </button>
          </div>
          <div class="filter-group" role="group" aria-label="按来源筛选">
            <button
              type="button"
              class="filter-pill"
              :aria-pressed="origin === ''"
              @click="
                origin = '';
                page = 1;
              "
            >
              全部来源
            </button>
            <button
              v-for="o in FRUIT_ORIGINS"
              :key="o.value"
              type="button"
              class="filter-pill"
              :aria-pressed="origin === o.value"
              @click="
                origin = o.value;
                page = 1;
              "
            >
              {{ o.label }}
            </button>
          </div>
          <div class="filter-group" role="group" aria-label="按培育状态筛选">
            <button
              type="button"
              class="filter-pill"
              :aria-pressed="cultivation === 'all'"
              @click="
                cultivation = 'all';
                page = 1;
              "
            >
              全部培育
            </button>
            <button
              type="button"
              class="filter-pill cult-yes"
              :aria-pressed="cultivation === 'cultivated'"
              :disabled="!cultivationReady"
              :title="
                cultivationReady
                  ? '只看生效角色已培育的水果'
                  : '培育数据待同步，请保持角色在线后刷新'
              "
              @click="
                cultivation = 'cultivated';
                page = 1;
              "
            >
              已培育
            </button>
            <button
              type="button"
              class="filter-pill cult-no"
              :aria-pressed="cultivation === 'uncultivated'"
              :disabled="!cultivationReady"
              :title="
                cultivationReady
                  ? '只看生效角色未培育的水果'
                  : '培育数据待同步，请保持角色在线后刷新'
              "
              @click="
                cultivation = 'uncultivated';
                page = 1;
              "
            >
              未培育
            </button>
            <span v-if="!cultivationReady" class="cult-pending-hint">培育待同步</span>
          </div>
        </div>

        <div class="picker-bulk-row">
          <span class="bulk-count"
            >当前筛选 <b>{{ filteredFlowers.length }}</b> 种 · 已选
            <b>{{ selectedList.length }}</b> / {{ maxRemainingSlots }}</span
          >
          <div class="bulk-actions">
            <button
              type="button"
              class="mini-btn"
              :disabled="saving || !selectableFilteredCount"
              @click="selectAllFiltered"
            >
              全选当前筛选 ({{ selectableFilteredCount }})
            </button>
            <button
              type="button"
              class="mini-btn"
              :disabled="saving || !selectedList.length"
              @click="clearSelected"
            >
              清空已选
            </button>
          </div>
        </div>
      </section>

      <p v-if="notice" class="rule-notice" role="status">{{ notice }}</p>

      <div class="picker-grid-wrap">
        <p v-if="!pagedFlowers.length" class="picker-empty">
          <template v-if="cultivation === 'cultivated'">当前条件下没有已培育的水果。</template>
          <template v-else-if="cultivation === 'uncultivated'">当前条件下没有未培育的水果。</template>
          <template v-else-if="sourceMode === 'stock'"
            >当前暂未同步到有库存水果，可切换到「全部水果」预先配置价格。</template
          >
          <template v-else>没有符合条件的水果。</template>
        </p>
        <div v-else class="picker-grid">
          <div
            v-for="f in pagedFlowers"
            :key="f.flowerId"
            class="flower-tile"
            :class="{
              selected: selectedSet.has(f.flowerId),
              occupied:
                !selectedSet.has(f.flowerId) &&
                occupiedByOther.has(f.flowerId) &&
                !allowReassign,
            }"
            role="button"
            tabindex="0"
            :aria-pressed="selectedSet.has(f.flowerId)"
            @click="toggleFlower(f)"
            @keydown.enter.prevent="toggleFlower(f)"
            @keydown.space.prevent="toggleFlower(f)"
          >
            <FruitImage :fruit-id="f.flowerId" :size="36" />
            <div class="tile-info">
              <div class="tile-name-row">
                <b>{{ f.shortName }}</b>
                <span
                  class="quality-dot"
                  :class="'q-' + (f.quality || 0)"
                  :title="fruitQualityLabel(f.quality)"
                />
              </div>
              <small v-if="f.groups > 0" class="tile-stock"
                >{{ f.accountCount }}号共 {{ coinText(String(f.groups)) }} 组</small
              >
              <small v-else class="tile-stock muted-stock"
                >#{{ f.flowerId }} · {{ fruitQualityLabel(f.quality) }}</small
              >
              <small v-if="occupiedByOther.has(f.flowerId)" class="tile-occupied">
                {{
                  allowReassign && selectedSet.has(f.flowerId)
                    ? '保存时从他组移入'
                    : `已在「${occupiedByOther.get(f.flowerId)}」`
                }}
              </small>
            </div>
            <span class="tile-check" aria-hidden="true">{{
              selectedSet.has(f.flowerId) ? '✓' : '+'
            }}</span>
          </div>
        </div>
      </div>

      <nav v-if="pageCount > 1" class="picker-pager" aria-label="选果分页">
        <button type="button" class="mini-btn" :disabled="page <= 1" @click="page--">
          上一页
        </button>
        <span>第 {{ page }} / {{ pageCount }} 页</span>
        <button type="button" class="mini-btn" :disabled="page >= pageCount" @click="page++">
          下一页
        </button>
      </nav>

      <details v-if="selectedList.length" class="custom-price-drawer">
        <summary>逐果单独改价（可选 · 已单独改价 {{ customOverrideCount }} 种）</summary>
        <div class="custom-price-list">
          <div
            v-for="item in selectedList.slice(0, 80)"
            :key="item.flowerId"
            class="custom-price-row"
          >
            <span class="custom-flower-label">
              <FruitImage :fruit-id="item.flowerId" :size="22" />
              <b>{{ item.flowerName }}</b>
            </span>
            <div class="custom-price-control">
              <input
                type="number"
                inputmode="numeric"
                :min="MIN_LISTING_UNIT_PRICE"
                max="50000000000"
                step="1"
                :placeholder="String(basePrice || MIN_LISTING_UNIT_PRICE)"
                :value="customPrices[item.flowerId] ?? ''"
                :aria-label="item.flowerName + '单独单价'"
                :disabled="saving"
                @input="setCustomPrice(item.flowerId, ($event.target as HTMLInputElement).value)"
              />
              <span>果贸币</span>
            </div>
          </div>
          <p v-if="selectedList.length > 80" class="muted">
            超过 80 种水果时，可保存后在「最终价格」页搜索任意果种快速微调单价。
          </p>
        </div>
      </details>

      <footer class="rule-modal-footer">
        <div class="footer-summary">
          <b>已选 {{ selectedList.length }} 种水果</b>
          <small>
            默认 {{ validBasePrice ? coinText(String(basePrice)) : '—' }} 果贸币/组
            <template v-if="selectedTotalGroups > 0">
              · 全号共 {{ coinText(String(selectedTotalGroups)) }} 组在库</template
            >
          </small>
        </div>
        <div class="footer-actions">
          <button type="button" class="button" :disabled="saving" @click="emit('close')">
            取消
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="saving || !canSubmit"
            @click="submit"
          >
            {{ saving ? '正在保存同步…' : editingRule ? '保存修改并同步全号' : '添加并同步全号' }}
          </button>
        </div>
      </footer>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FruitImage from './FruitImage.vue'
import {
  ALL_MARKET_FRUIT_IDS,
  FRUIT_ORIGINS,
  FRUIT_QUALITIES,
  fruitCatalogMetadata,
  fruitQualityLabel,
  matchesFruitOrigin,
  type FruitOriginFilter,
} from '../utils/fruitCatalog'
import { coinText, MIN_LISTING_UNIT_PRICE } from '../utils/flowerMarket'
import {
  channelBadge,
  MAX_FLOWERS_PER_PROFILE,
  resolveCultivatedSet,
  ruleScopesOverlap,
  type AggregatedInventoryFlower,
  type CultivationFilter,
  type SellProfileAccountSummary,
  type SellProfileFlowerItem,
  type SellProfileRule,
} from '../utils/flowerSellProfile'

const props = defineProps<{
  open: boolean
  editingRule: SellProfileRule | null
  otherRules: SellProfileRule[]
  accounts: SellProfileAccountSummary[]
  overviewCultivatedIds?: number[] | null
  aggregatedInventory: AggregatedInventoryFlower[]
  name: (id: number, platform?: number, fallbackName?: string) => string
  saving: boolean
}>()

const emit = defineEmits<{
  close: []
  save: [payload: { rule: SellProfileRule; reassignIds: number[] }]
}>()

const PRICE_PRESETS = [1, 2, 3, 5, 10] as const
const PAGE_SIZE = 30

const ruleName = ref('')
const basePrice = ref<number>(MIN_LISTING_UNIT_PRICE)
const ruleScopeMode = ref<'all' | 'custom'>('all')
const ruleAccountIds = ref<number[]>([])
const selectedMap = ref<Record<number, string>>({})
const customPrices = ref<Record<number, number>>({})
const allowReassign = ref(false)
const sourceMode = ref<'stock' | 'all' | 'selected'>('stock')
const search = ref('')
const quality = ref(0)
const origin = ref<FruitOriginFilter>('')
const cultivation = ref<CultivationFilter>('all')
const page = ref(1)
const notice = ref('')

const scopedAccounts = computed(() => {
  if (ruleScopeMode.value === 'custom' && ruleAccountIds.value.length > 0) {
    const pickedSet = new Set(ruleAccountIds.value)
    return props.accounts.filter((a) => pickedSet.has(a.id))
  }
  return props.accounts
})

const preferredPlatform = computed<number | undefined>(() => {
  const list = scopedAccounts.value
  return list.length > 0 && list.every((a) => a.platform === 1) ? 1 : undefined
})

const scopedCultivatedSet = computed(() => {
  if (ruleScopeMode.value === 'custom' && ruleAccountIds.value.length > 0) {
    return resolveCultivatedSet(scopedAccounts.value)
  }
  return resolveCultivatedSet(props.accounts, props.overviewCultivatedIds)
})
const cultivationReady = computed(() => scopedCultivatedSet.value !== null)

watch(cultivationReady, (ready) => {
  if (!ready && cultivation.value !== 'all') {
    cultivation.value = 'all'
    page.value = 1
    notice.value = '所选角色的培育数据尚未同步，已自动切回「全部培育」。'
  }
})

const stockMap = computed(() => {
  const m = new Map<number, AggregatedInventoryFlower>()
  for (const row of props.aggregatedInventory) m.set(row.flowerId, row)
  return m
})

type FruitTile = {
  flowerId: number
  fullName: string
  shortName: string
  searchText: string
  quality: number | null
  groups: number
  accountCount: number
}

const universe = computed<FruitTile[]>(() => {
  const map = new Map<number, FruitTile>()
  const platform = preferredPlatform.value
  for (const id of ALL_MARKET_FRUIT_IDS) {
    const meta = fruitCatalogMetadata(id)
    const inv = stockMap.value.get(id)
    const full = props.name(id, platform, inv?.name)
    map.set(id, {
      flowerId: id,
      fullName: full,
      shortName: full.replace(/\s*#\d+$/, ''),
      searchText: `${full} ${meta.name} ${meta.zfbName || ''} ${id}`.toLocaleLowerCase(),
      quality: meta.quality,
      groups: inv?.groups ?? 0,
      accountCount: inv?.accountCount ?? 0,
    })
  }
  for (const inv of props.aggregatedInventory) {
    if (!map.has(inv.flowerId)) {
      const meta = fruitCatalogMetadata(inv.flowerId)
      const full = props.name(inv.flowerId, platform, inv.name)
      map.set(inv.flowerId, {
        flowerId: inv.flowerId,
        fullName: full,
        shortName: (inv.name || full).replace(/\s*#\d+$/, ''),
        searchText: `${full} ${inv.name || ''} ${meta.name} ${meta.zfbName || ''} ${inv.flowerId}`.toLocaleLowerCase(),
        quality: meta.quality,
        groups: inv.groups,
        accountCount: inv.accountCount,
      })
    }
  }
  return [...map.values()].sort(
    (a, b) => b.groups - a.groups || (b.quality ?? 0) - (a.quality ?? 0) || a.flowerId - b.flowerId,
  )
})

const stockFlowersCount = computed(() => universe.value.filter((f) => f.groups > 0).length)

const effectiveScopeIds = computed<number[] | undefined>(() =>
  ruleScopeMode.value === 'custom' && ruleAccountIds.value.length ? ruleAccountIds.value : undefined,
)

const occupiedByOther = computed(() => {
  const m = new Map<number, string>()
  const scope = ruleScopeMode.value === 'custom' ? ruleAccountIds.value : undefined
  props.otherRules.forEach((rule, idx) => {
    if (ruleScopeMode.value === 'custom' && !ruleAccountIds.value.length) return
    if (!ruleScopesOverlap(scope, rule.accountIds)) return
    const title = rule.name || `规则 #${idx + 1}`
    for (const f of rule.flowers) m.set(f.flowerId, title)
  })
  return m
})

const otherDistinctFlowerSet = computed(() => {
  const s = new Set<number>()
  for (const rule of props.otherRules) {
    for (const f of rule.flowers) s.add(f.flowerId)
  }
  return s
})

const otherFlowerCount = computed(() => otherDistinctFlowerSet.value.size)
const selectedSet = computed(() => new Set(Object.keys(selectedMap.value).map(Number)))
const selectedList = computed(() =>
  Object.entries(selectedMap.value)
    .map(([id, name]) => ({ flowerId: Number(id), flowerName: name }))
    .sort((a, b) => a.flowerId - b.flowerId),
)

const maxRemainingSlots = computed(() => {
  const overlapCount = selectedList.value.filter((f) =>
    otherDistinctFlowerSet.value.has(f.flowerId),
  ).length
  return Math.max(0, MAX_FLOWERS_PER_PROFILE - otherFlowerCount.value + overlapCount)
})

const filteredFlowers = computed(() => {
  const q = search.value.trim().toLocaleLowerCase()
  const cultivated = scopedCultivatedSet.value
  return universe.value.filter((f) => {
    if (sourceMode.value === 'stock' && f.groups <= 0) return false
    if (sourceMode.value === 'selected' && !selectedSet.value.has(f.flowerId)) return false
    if (quality.value && f.quality !== quality.value) return false
    if (!matchesFruitOrigin(f.flowerId, origin.value)) return false
    if (cultivation.value === 'cultivated' && (!cultivated || !cultivated.has(f.flowerId))) {
      return false
    }
    if (cultivation.value === 'uncultivated' && (!cultivated || cultivated.has(f.flowerId))) {
      return false
    }
    if (q && !f.searchText.includes(q)) return false
    return true
  })
})

const selectableFiltered = computed(() =>
  filteredFlowers.value.filter(
    (f) =>
      !selectedSet.value.has(f.flowerId) &&
      (allowReassign.value || !occupiedByOther.value.has(f.flowerId)),
  ),
)
const selectableFilteredCount = computed(() => selectableFiltered.value.length)

const pageCount = computed(() => Math.max(1, Math.ceil(filteredFlowers.value.length / PAGE_SIZE)))
const pagedFlowers = computed(() => {
  const p = Math.min(page.value, pageCount.value)
  const start = (p - 1) * PAGE_SIZE
  return filteredFlowers.value.slice(start, start + PAGE_SIZE)
})

const selectedTotalGroups = computed(() =>
  selectedList.value.reduce((sum, f) => sum + (stockMap.value.get(f.flowerId)?.groups ?? 0), 0),
)

const customOverrideCount = computed(
  () =>
    selectedList.value.filter((f) => {
      const v = customPrices.value[f.flowerId]
      return (
        typeof v === 'number' &&
        Number.isSafeInteger(v) &&
        v >= MIN_LISTING_UNIT_PRICE &&
        v !== basePrice.value
      )
    }).length,
)

const validBasePrice = computed(
  () =>
    Number.isSafeInteger(basePrice.value) &&
    basePrice.value >= MIN_LISTING_UNIT_PRICE &&
    basePrice.value <= 50_000_000_000,
)
const validScope = computed(() => ruleScopeMode.value === 'all' || ruleAccountIds.value.length >= 1)
const canSubmit = computed(
  () => validBasePrice.value && validScope.value && selectedList.value.length >= 1,
)

function toggleRuleAccount(accountId: number) {
  if (props.saving) return
  if (ruleAccountIds.value.includes(accountId)) {
    ruleAccountIds.value = ruleAccountIds.value.filter((id) => id !== accountId)
  } else {
    ruleAccountIds.value = [...ruleAccountIds.value, accountId]
  }
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    notice.value = ''
    search.value = ''
    quality.value = 0
    origin.value = ''
    cultivation.value = 'all'
    page.value = 1
    allowReassign.value = false
    if (props.editingRule) {
      ruleName.value = props.editingRule.name || ''
      basePrice.value = props.editingRule.pricePerGroup
      if (props.editingRule.accountIds?.length) {
        ruleScopeMode.value = 'custom'
        ruleAccountIds.value = [...props.editingRule.accountIds]
      } else {
        ruleScopeMode.value = 'all'
        ruleAccountIds.value = []
      }
      const nextSel: Record<number, string> = {}
      const nextCustom: Record<number, number> = {}
      for (const f of props.editingRule.flowers) {
        nextSel[f.flowerId] = (
          f.flowerName || props.name(f.flowerId, preferredPlatform.value)
        ).replace(/\s*#\d+$/, '')
        if (f.pricePerGroup !== undefined && f.pricePerGroup !== props.editingRule.pricePerGroup) {
          nextCustom[f.flowerId] = f.pricePerGroup
        }
      }
      selectedMap.value = nextSel
      customPrices.value = nextCustom
      sourceMode.value = stockFlowersCount.value > 0 ? 'stock' : 'all'
    } else {
      ruleName.value = ''
      basePrice.value = MIN_LISTING_UNIT_PRICE
      ruleScopeMode.value = 'all'
      ruleAccountIds.value = []
      selectedMap.value = {}
      customPrices.value = {}
      sourceMode.value = stockFlowersCount.value > 0 ? 'stock' : 'all'
    }
  },
)

function toggleFlower(f: FruitTile) {
  if (props.saving) return
  notice.value = ''
  const next = { ...selectedMap.value }
  if (next[f.flowerId]) {
    delete next[f.flowerId]
    const nextC = { ...customPrices.value }
    delete nextC[f.flowerId]
    customPrices.value = nextC
    selectedMap.value = next
    return
  }
  if (occupiedByOther.value.has(f.flowerId) && !allowReassign.value) {
    notice.value = `「${f.shortName}」已在生效角色重叠的「${occupiedByOther.value.get(f.flowerId)}」中；可切换上方「仅指定角色」错开角色，或勾选「允许从其他规则移入」。`
    return
  }
  const willAddNet = otherDistinctFlowerSet.value.has(f.flowerId) ? 0 : 1
  const totalDistinct =
    otherFlowerCount.value +
    selectedList.value.filter((x) => !otherDistinctFlowerSet.value.has(x.flowerId)).length +
    willAddNet
  if (totalDistinct > MAX_FLOWERS_PER_PROFILE) {
    notice.value = `单套卖果配置最多包含 ${MAX_FLOWERS_PER_PROFILE} 种水果，已达上限。`
    return
  }
  next[f.flowerId] = f.shortName
  selectedMap.value = next
}

function selectAllFiltered() {
  if (props.saving) return
  notice.value = ''
  const next = { ...selectedMap.value }
  let added = 0
  let skippedLimit = 0
  let curDistinct =
    otherFlowerCount.value +
    selectedList.value.filter((x) => !otherDistinctFlowerSet.value.has(x.flowerId)).length
  for (const f of selectableFiltered.value) {
    const net = otherDistinctFlowerSet.value.has(f.flowerId) ? 0 : 1
    if (curDistinct + net > MAX_FLOWERS_PER_PROFILE) {
      skippedLimit++
      continue
    }
    next[f.flowerId] = f.shortName
    curDistinct += net
    added++
  }
  selectedMap.value = next
  if (skippedLimit > 0) {
    notice.value = `已批量勾选 ${added} 种水果，其余 ${skippedLimit} 种超出 ${MAX_FLOWERS_PER_PROFILE} 种上限已跳过。`
  } else if (added > 0) {
    notice.value = `已一键勾选 ${added} 种水果。`
  }
}

function clearSelected() {
  if (props.saving) return
  selectedMap.value = {}
  customPrices.value = {}
  notice.value = ''
}

function setCustomPrice(flowerId: number, raw: string) {
  const next = { ...customPrices.value }
  const trimmed = raw.trim()
  if (!trimmed) {
    delete next[flowerId]
  } else {
    const n = Number(trimmed)
    if (Number.isSafeInteger(n) && n >= MIN_LISTING_UNIT_PRICE && n <= 50_000_000_000) {
      next[flowerId] = n
    }
  }
  customPrices.value = next
}

function submit() {
  if (!canSubmit.value || props.saving) return
  const flowers: SellProfileFlowerItem[] = selectedList.value.map((f) => {
    const custom = customPrices.value[f.flowerId]
    return {
      flowerId: f.flowerId,
      flowerName: f.flowerName,
      ...(typeof custom === 'number' &&
      Number.isSafeInteger(custom) &&
      custom >= MIN_LISTING_UNIT_PRICE &&
      custom !== basePrice.value
        ? { pricePerGroup: custom }
        : {}),
    }
  })
  const reassignIds = selectedList.value
    .filter((f) => occupiedByOther.value.has(f.flowerId))
    .map((f) => f.flowerId)
  const scopedIds = effectiveScopeIds.value
    ? [...effectiveScopeIds.value].sort((a, b) => a - b)
    : undefined
  const rule: SellProfileRule = {
    id:
      props.editingRule?.id ||
      `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: ruleName.value.trim().slice(0, 40),
    pricePerGroup: basePrice.value,
    enabled: props.editingRule ? props.editingRule.enabled : true,
    ...(scopedIds ? { accountIds: scopedIds } : {}),
    flowers,
  }
  emit('save', { rule, reassignIds })
}
</script>

<style scoped>
.rule-modal-body { display: grid; gap: 12px; color: var(--market-forest, #173e33); }
.rule-price-bar { display: grid; gap: 10px; padding: 12px 14px; border-radius: 12px; background: #f2f8f4; border: 1px solid rgba(23, 62, 51, 0.12); }
.rule-price-inputs { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 10px; }
.rule-field { display: grid; gap: 4px; font-size: 12px; color: var(--market-muted, #62786c); }
.rule-field input { width: 100%; min-width: 0; min-height: 38px; padding: 7px 10px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 13px; }
.coin-input-shell { display: flex; align-items: center; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; padding-right: 10px; }
.coin-input-shell:focus-within { border-color: var(--market-jade, #007f58); }
.coin-input-shell input { border: 0; background: transparent; font-weight: 650; font-variant-numeric: tabular-nums; font-size: 15px; color: #9b6010; outline: none; }
.coin-input-shell span { flex: none; font-size: 12px; color: var(--market-muted, #62786c); }
.price-presets { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.preset-label { font-size: 11px; color: var(--market-muted, #62786c); margin-right: 2px; }
.preset-chip { min-height: 28px; padding: 3px 10px; border: 1px solid #cbe0d3; border-radius: 999px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 12px; cursor: pointer; transition: background-color 140ms cubic-bezier(0.23, 1, 0.32, 1), color 140ms, border-color 140ms; }
.preset-chip[aria-pressed="true"] { background: var(--market-jade, #007f58); border-color: var(--market-jade, #007f58); color: #fff; font-weight: 600; }
.move-conflict-toggle { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--market-muted, #62786c); cursor: pointer; }
.move-conflict-toggle input { width: 15px; height: 15px; accent-color: var(--market-jade, #007f58); margin: 0; }

.rule-scope-box { display: grid; gap: 8px; padding-top: 8px; border-top: 1px dashed rgba(23, 62, 51, 0.14); }
.rule-scope-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.scope-mode-pills { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.scope-quick-btns { margin-left: auto; display: inline-flex; gap: 8px; }
.scope-link-btn { border: 0; background: transparent; padding: 2px 4px; color: var(--market-jade, #007f58); font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; }
.rule-role-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.role-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border: 1px solid #cadcd1; border-radius: 8px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 11.5px; cursor: pointer; transition: background-color 140ms, border-color 140ms; }
.role-chip small { font-size: 10px; color: #7e9387; }
.role-chip[aria-pressed="true"] { background: #dff5e8; border-color: var(--market-jade, #007f58); font-weight: 600; }
.role-ch-dot { width: 16px; height: 16px; border-radius: 4px; display: inline-grid; place-items: center; font-size: 10px; font-weight: 700; color: #fff; background: #007f58; flex: none; }
.role-ch-dot.tone-official { background: #1e8755; }
.role-ch-dot.tone-douyin { background: #364fc7; }
.role-ch-dot.tone-channel { background: #b46914; }
.role-ch-dot.tone-alipay { background: #1971c2; }
.role-ch-dot.tone-other { background: #5c7065; }
.role-empty-hint { width: 100%; margin: 2px 0 0; font-size: 11px; color: #9c6216; }

.rule-picker-bar { display: grid; gap: 8px; }
.picker-source-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.source-tabs { display: inline-flex; gap: 4px; padding: 3px; border-radius: 9px; background: #eaf3ed; }
.source-tab { min-height: 32px; padding: 4px 11px; border: 0; border-radius: 7px; background: transparent; color: var(--market-muted, #62786c); font: inherit; font-size: 12px; cursor: pointer; transition: background-color 140ms, color 140ms; }
.source-tab em { font-style: normal; font-size: 11px; opacity: 0.78; margin-left: 2px; font-variant-numeric: tabular-nums; }
.source-tab[aria-selected="true"] { background: #fff; color: var(--market-forest, #173e33); font-weight: 650; box-shadow: 0 1px 2px rgba(23, 62, 51, 0.08); }
.picker-search-wrap { flex: 1 1 180px; max-width: 260px; display: flex; align-items: center; gap: 6px; padding: 0 10px; height: 36px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; }
.picker-search-wrap svg { width: 15px; height: 15px; flex: none; fill: none; stroke: #6e8a7c; stroke-width: 1.8; }
.picker-search-wrap input { width: 100%; border: 0; background: transparent; color: var(--market-forest, #173e33); font: inherit; font-size: 13px; outline: none; padding: 0; }

.picker-filter-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; }
.filter-group { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.filter-pill { min-height: 28px; padding: 2px 9px; border: 1px solid transparent; border-radius: 6px; background: #f3f8f5; color: #4a6858; font: inherit; font-size: 11px; cursor: pointer; }
.filter-pill.q-1 { color: #48752d; }
.filter-pill.q-2 { color: #226d99; }
.filter-pill.q-3 { color: #765299; }
.filter-pill.q-4 { color: #966313; }
.filter-pill.q-5 { color: #ad3f67; }
.filter-pill.cult-yes { color: #0f7651; }
.filter-pill.cult-no { color: #9a5e14; }
.filter-pill:disabled { opacity: 0.45; cursor: not-allowed; }
.filter-pill[aria-pressed="true"] { background: var(--market-forest, #173e33); color: #fff; font-weight: 600; }
.cult-pending-hint { font-size: 10.5px; color: var(--market-muted, #62786c); padding-left: 2px; }

.picker-bulk-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding-top: 4px; border-top: 1px dashed rgba(23, 62, 51, 0.12); }
.bulk-count { font-size: 12px; color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }
.bulk-count b { color: var(--market-forest, #173e33); }
.bulk-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.mini-btn { min-height: 30px; padding: 3px 10px; border: 1px solid #c5dacd; border-radius: 7px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 12px; cursor: pointer; }
.mini-btn:hover:not(:disabled) { border-color: var(--market-jade, #007f58); color: var(--market-jade, #007f58); }
.mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.rule-notice { margin: 0; padding: 7px 10px; border-radius: 8px; background: #fff8ea; border: 1px solid #ebd7aa; color: #875914; font-size: 12px; }

.picker-grid-wrap { max-height: 320px; overflow-y: auto; padding: 2px; scrollbar-width: thin; }
.picker-empty { margin: 20px 0; text-align: center; font-size: 12px; color: var(--market-muted, #62786c); }
.picker-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.flower-tile { display: flex; align-items: center; gap: 8px; padding: 8px 9px; border: 1px solid rgba(23, 62, 51, 0.13); border-radius: 10px; background: #fff; cursor: pointer; transition: border-color 140ms, background-color 140ms, transform 120ms; min-width: 0; user-select: none; }
.flower-tile:active { transform: scale(0.98); }
.flower-tile.selected { border-color: var(--market-jade, #007f58); background: #eaf7f0; }
.flower-tile.occupied { opacity: 0.56; background: #f6f8f7; }
.tile-info { flex: 1; min-width: 0; display: grid; gap: 1px; }
.tile-name-row { display: flex; align-items: center; gap: 5px; min-width: 0; }
.tile-name-row b { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.quality-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: #9db0a6; }
.quality-dot.q-1 { background: #5a8e3a; }
.quality-dot.q-2 { background: #2d87ba; }
.quality-dot.q-3 { background: #8960b0; }
.quality-dot.q-4 { background: #c5841d; }
.quality-dot.q-5 { background: #cf4a7b; }
.tile-stock { font-size: 10px; color: var(--market-jade, #007f58); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile-stock.muted-stock { color: var(--market-muted, #62786c); }
.tile-occupied { font-size: 10px; color: #9c6216; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile-check { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; flex: none; font-size: 12px; font-weight: 700; background: #edf4ef; color: var(--market-muted, #62786c); }
.flower-tile.selected .tile-check { background: var(--market-jade, #007f58); color: #fff; }

.picker-pager { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 12px; color: var(--market-muted, #62786c); }

.custom-price-drawer { border: 1px solid rgba(23, 62, 51, 0.12); border-radius: 9px; padding: 8px 12px; background: #fafdfb; font-size: 12px; }
.custom-price-drawer summary { cursor: pointer; font-weight: 600; color: var(--market-forest, #173e33); }
.custom-price-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 10px; max-height: 180px; overflow-y: auto; }
.custom-price-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; border-radius: 7px; background: #fff; border: 1px solid rgba(23, 62, 51, 0.09); }
.custom-flower-label { display: flex; align-items: center; gap: 6px; min-width: 0; }
.custom-flower-label b { font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.custom-price-control { display: flex; align-items: center; gap: 4px; flex: none; }
.custom-price-control input { width: 64px; height: 28px; padding: 2px 6px; border: 1px solid #c9dcd0; border-radius: 6px; text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; }
.custom-price-control span { font-size: 11px; color: var(--market-muted, #62786c); }

.rule-modal-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid rgba(23, 62, 51, 0.12); }
.footer-summary { display: grid; gap: 2px; }
.footer-summary b { font-size: 13px; }
.footer-summary small { font-size: 11px; color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }
.footer-actions { display: flex; gap: 8px; }

@media (max-width: 640px) {
  .rule-price-inputs { grid-template-columns: 1fr; }
  .picker-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .flower-tile { position: relative; padding: 7px 7px; gap: 6px; }
  .flower-tile :deep(.fruit-image) { width: 28px !important; height: 28px !important; }
  .flower-tile :deep(.fruit-image-fallback) { font-size: 20px; }
  .tile-name-row { padding-right: 18px; gap: 4px; }
  .tile-check { position: absolute; top: 6px; right: 6px; width: 16px; height: 16px; font-size: 10px; }
  .custom-price-list { grid-template-columns: 1fr; }
  .picker-search-wrap { max-width: none; flex-basis: 100%; }
  .move-conflict-toggle { margin-left: 0; flex-basis: 100%; }
  .rule-modal-footer { flex-direction: column; align-items: stretch; }
  .footer-actions { justify-content: flex-end; }
}
@media (max-width: 380px) {
  .picker-grid { grid-template-columns: 1fr; }
}
</style>
