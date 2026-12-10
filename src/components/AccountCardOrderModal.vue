<template>
  <a-modal
    :open="open"
    title="调整角色卡片位置"
    :width="760"
    centered
    :footer="null"
    :mask-closable="false"
    wrap-class-name="account-card-order-modal"
    @cancel="emit('close')"
  >
    <div class="order-modal-body">
      <p class="order-help">
        拖动角色格子或直接选择目标格位调整顺序，保存后永久保留在当前域名浏览器本地（清除缓存后重置）；若角色在任意设备被删除，后续角色将自动往前递进。
      </p>

      <div class="order-summary">
        <span>共 {{ draft.length }} 个角色 · 第 1 格为首页首张卡片</span>
        <span v-if="hasPendingChanges" class="order-dirty-tag">有未保存调整</span>
      </div>

      <div ref="gridContainerRef" class="order-grid-scroll">
        <VueDraggable
          v-model="draft"
          item-key="id"
          tag="div"
          class="order-grid"
          handle=".slot-drag-area"
          :animation="reducedMotion ? 0 : 150"
          :force-fallback="true"
          :fallback-tolerance="5"
          ghost-class="order-slot-ghost"
          chosen-class="order-slot-chosen"
          @end="handleDragEnd"
        >
          <template #item="{ element: item, index }">
            <div
              class="order-slot-card"
              :class="{
                'is-first': index === 0,
                'is-highlighted': highlightAccountId === item.id,
                'is-expired': item.expired,
              }"
              :data-account-id="item.id"
              :data-slot-index="index + 1"
            >
              <div class="slot-drag-area" title="按住拖动调整格子位置">
                <div class="slot-top">
                  <div class="slot-badge-group">
                    <span class="slot-grip" aria-hidden="true">⠿</span>
                    <span class="slot-index-badge">第 {{ index + 1 }} 格</span>
                  </div>
                  <div class="slot-server" :title="item.serverLabel">
                    <span class="slot-server-text">{{ item.serverLabel }}</span>
                  </div>
                </div>

                <div class="slot-identity">
                  <span
                    class="slot-status-dot"
                    :style="{ backgroundColor: item.statusColor }"
                    :title="item.statusLabel"
                    :aria-label="item.statusLabel"
                  />
                  <strong class="slot-nickname" :title="item.nickname">{{ item.nickname }}</strong>
                  <span v-if="item.expired" class="slot-expired-tag">已过期</span>
                </div>

                <div class="slot-account-mask" :title="item.accountMask">账号：{{ item.accountMask }}</div>
              </div>

              <div class="slot-controls">
                <button
                  type="button"
                  class="slot-move-btn"
                  :disabled="index === 0"
                  :aria-label="`将「${item.nickname}」前移一格`"
                  title="前移一格"
                  @click="moveTo(index, index - 1)"
                >
                  ←
                </button>
                <select
                  class="slot-position-select"
                  :value="index"
                  :aria-label="`调整「${item.nickname}」的格子位置`"
                  @change="handleSelectMove(index, $event)"
                >
                  <option v-for="pos in draft.length" :key="pos" :value="pos - 1">第 {{ pos }} 格</option>
                </select>
                <button
                  type="button"
                  class="slot-move-btn"
                  :disabled="index === draft.length - 1"
                  :aria-label="`将「${item.nickname}」后移一格`"
                  title="后移一格"
                  @click="moveTo(index, index + 1)"
                >
                  →
                </button>
              </div>
            </div>
          </template>
        </VueDraggable>
      </div>

      <div class="order-footer">
        <a-button :disabled="isDefaultOrder" @click="handleResetDefault">恢复默认顺序</a-button>
        <span class="order-footer-spacer" />
        <a-button @click="emit('close')">取消</a-button>
        <a-button type="primary" @click="handleSave">保存位置</a-button>
      </div>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import VueDraggable from 'vuedraggable'
import { applyAccountCardOrder, moveAccountCardToIndex } from '../utils/accountCardOrder'

export interface AccountCardOrderItem {
  id: number
  nickname: string
  serverLabel: string
  accountMask: string
  platform: number
  statusLabel: string
  statusColor: string
  expired: boolean
}

const props = defineProps<{
  open: boolean
  accounts: readonly AccountCardOrderItem[]
  defaultOrder: readonly number[]
  highlightAccountId?: number | null
}>()

const emit = defineEmits<{
  close: []
  save: [payload: { order: number[]; resetToDefault: boolean }]
}>()

const draft = ref<AccountCardOrderItem[]>([])
const initialOrder = ref<number[]>([])
const resetToDefaultRequested = ref(false)
const reducedMotion = ref(true)
const gridContainerRef = ref<HTMLElement | null>(null)

const sameOrder = (left: readonly number[], right: readonly number[]) =>
  left.length === right.length && left.every((id, index) => id === right[index])

const currentOrder = computed(() => draft.value.map(item => item.id))

const normalizedDefaultOrder = computed(() => {
  const { normalizedOrder } = applyAccountCardOrder(props.accounts, props.defaultOrder)
  return normalizedOrder
})

const isDefaultOrder = computed(() => sameOrder(currentOrder.value, normalizedDefaultOrder.value))
const hasPendingChanges = computed(() => !sameOrder(currentOrder.value, initialOrder.value))

watch(
  [() => props.open, () => props.highlightAccountId],
  async ([isOpen, highlightId]) => {
    if (!isOpen) return
    draft.value = props.accounts.map(item => ({ ...item }))
    initialOrder.value = props.accounts.map(item => item.id)
    resetToDefaultRequested.value = false
    reducedMotion.value =
      typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches

    if (highlightId) {
      await nextTick()
      const target = gridContainerRef.value?.querySelector<HTMLElement>(
        `.order-slot-card[data-account-id="${highlightId}"]`,
      )
      target?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.value ? 'auto' : 'smooth' })
    }
  },
  { immediate: true },
)

function moveTo(fromIndex: number, toIndex: number) {
  const nextIds = moveAccountCardToIndex(currentOrder.value, fromIndex, toIndex)
  const itemMap = new Map(draft.value.map(item => [item.id, item]))
  draft.value = nextIds.map(id => itemMap.get(id)!).filter(Boolean)
  resetToDefaultRequested.value = false
}

function handleSelectMove(fromIndex: number, event: Event) {
  const target = event.target as HTMLSelectElement | null
  const nextIndex = Number(target?.value)
  if (!Number.isInteger(nextIndex)) return
  moveTo(fromIndex, nextIndex)
}

function handleDragEnd() {
  resetToDefaultRequested.value = false
}

function handleResetDefault() {
  const itemMap = new Map(draft.value.map(item => [item.id, item]))
  const orderedDefault = normalizedDefaultOrder.value
    .map(id => itemMap.get(id))
    .filter((item): item is AccountCardOrderItem => Boolean(item))
  const seen = new Set(orderedDefault.map(item => item.id))
  const extras = draft.value.filter(item => !seen.has(item.id))
  draft.value = [...orderedDefault, ...extras]
  resetToDefaultRequested.value = true
}

function handleSave() {
  const order = draft.value.map(item => item.id)
  emit('save', {
    order,
    resetToDefault: resetToDefaultRequested.value && isDefaultOrder.value,
  })
}
</script>

<style scoped>
.order-modal-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.order-help {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.08);
  border: 1px solid rgba(var(--theme-primary-rgb, 34, 197, 94), 0.18);
  color: #3b5349;
  font-size: 12px;
  line-height: 1.65;
}

.order-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: #64748b;
}

.order-dirty-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.14);
  color: var(--theme-primary-dark, #16a34a);
  font-weight: 600;
}

.order-grid-scroll {
  max-height: min(56vh, 520px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  padding: 2px;
}

.order-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 212px), 1fr));
  gap: 10px;
}

.order-slot-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.1);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  min-width: 0;
  box-sizing: border-box;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

.order-slot-card.is-first {
  border-color: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.45);
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.04);
}

.order-slot-card.is-highlighted {
  border-color: var(--theme-primary, #22c55e);
  box-shadow: 0 0 0 2px rgba(var(--theme-primary-rgb, 34, 197, 94), 0.22);
}

.order-slot-card.is-expired {
  background: #fafafa;
}

.slot-drag-area {
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.slot-drag-area:active {
  cursor: grabbing;
}

.slot-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}

.slot-badge-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.slot-grip {
  color: #94a3b8;
  font-size: 16px;
  line-height: 1;
}

.slot-index-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.12);
  color: var(--theme-primary-dark, #16a34a);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.order-slot-card.is-first .slot-index-badge {
  background: var(--theme-primary, #22c55e);
  color: #ffffff;
}

.slot-server {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 11px;
  color: #475569;
  font-weight: 600;
}

.slot-server img {
  flex-shrink: 0;
}

.slot-server-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.slot-identity {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.slot-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.slot-nickname {
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.slot-expired-tag {
  flex-shrink: 0;
  font-size: 10px;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 4px;
  color: #cf1322;
  background: #fff1f0;
  border: 1px solid #ffa39e;
}

.slot-account-mask {
  font-size: 11px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.slot-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(15, 23, 42, 0.06);
}

.slot-move-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 7px;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.slot-move-btn:hover:not(:disabled) {
  border-color: var(--theme-primary, #22c55e);
  color: var(--theme-primary-dark, #16a34a);
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.08);
}

.slot-move-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.slot-position-select {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 6px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 7px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.slot-move-btn:focus-visible,
.slot-position-select:focus-visible {
  outline: 2px solid var(--theme-primary, #22c55e);
  outline-offset: 1px;
}

.order-slot-ghost {
  opacity: 0.35;
  border-style: dashed;
  border-color: var(--theme-primary, #22c55e);
  background: rgba(var(--theme-primary-rgb, 34, 197, 94), 0.1);
}

.order-slot-chosen {
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
}

.order-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid rgba(15, 23, 42, 0.08);
}

.order-footer-spacer {
  flex: 1;
  min-width: 8px;
}

@media (max-width: 520px) {
  .order-grid {
    grid-template-columns: 1fr;
  }

  .slot-move-btn {
    width: 36px;
    height: 36px;
  }

  .slot-position-select {
    height: 36px;
  }

  .order-footer {
    justify-content: flex-end;
  }

  .order-footer-spacer {
    display: none;
  }
}
</style>
