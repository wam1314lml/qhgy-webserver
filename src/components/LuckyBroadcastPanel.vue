<template>
  <section class="lucky-broadcast-card" :class="themeClass" aria-label="近期好运播报">
    <header class="lucky-broadcast-header">
      <div class="lucky-broadcast-title-group">
        <h3>近期好运播报</h3>
      </div>
      <div class="lucky-broadcast-meta">
        <span>近 {{ recentHours }} 小时 · 实时脱敏记录</span>
        <a-button
          type="text"
          size="small"
          class="broadcast-refresh-btn"
          :loading="loading"
          aria-label="刷新好运播报"
          @click="$emit('refresh')"
        >
          <ReloadOutlined />
        </a-button>
      </div>
    </header>

    <a-alert
      v-if="error"
      type="warning"
      show-icon
      :message="error"
      style="margin-bottom: 12px"
    />

    <a-spin :spinning="loading">
      <div v-if="items.length > 0" class="lucky-broadcast-list">
        <div
          v-for="(item, idx) in items"
          :key="`${item.maskedUsername}-${item.occurredAt}-${idx}`"
          class="lucky-broadcast-row"
          :class="{ 'is-grand-row': item.isGrandPrize }"
        >
          <div class="broadcast-row-left">
            <div class="broadcast-user-line">
              <span class="broadcast-username">{{ item.maskedUsername }}</span>
              <span v-if="item.isGrandPrize" class="grand-prize-pill">好运大奖</span>
            </div>
            <div class="broadcast-time">{{ item.displayTimeText || item.occurredAt }}</div>
          </div>
          <div class="broadcast-row-right">
            <span class="broadcast-reward" :class="{ 'is-grand-reward': item.isGrandPrize }">
              {{ formatReward(item) }}
            </span>
          </div>
        </div>
      </div>

      <div v-else-if="!loading && !error" class="lucky-broadcast-empty">
        近 {{ recentHours }} 小时暂无中奖播报
      </div>
    </a-spin>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ReloadOutlined } from '@ant-design/icons-vue'

export interface LuckyBroadcastItem {
  maskedUsername: string
  prizeName: string
  rewardType: 'points' | 'time' | 'text'
  rewardValue: string
  isGrandPrize: boolean
  occurredAt: string
  displayTimeText: string
}

const props = withDefaults(
  defineProps<{
    items: LuckyBroadcastItem[]
    loading?: boolean
    recentHours?: number
    error?: string
    themePreset?: 'sea-salt' | 'jade' | 'purple' | 'dynamic'
  }>(),
  {
    loading: false,
    recentHours: 24,
    error: '',
    themePreset: 'sea-salt',
  },
)

defineEmits<{
  refresh: []
}>()

const themeClass = computed(() => `theme-${props.themePreset}`)

const cleanNumeric = (raw: string) => {
  const num = Number(raw)
  if (!Number.isFinite(num)) return raw
  return Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(2)))
}

const formatReward = (item: LuckyBroadcastItem) => {
  if (item.rewardType === 'points') {
    return `+${cleanNumeric(item.rewardValue)} 点`
  }
  if (item.rewardType === 'time') {
    return `+${cleanNumeric(item.rewardValue)} 小时`
  }
  return item.prizeName || item.rewardValue
}
</script>

<style scoped>
.lucky-broadcast-card {
  --lb-primary: #287eae;
  --lb-primary-dark: #1d5d84;
  --lb-primary-rgb: 40, 126, 174;
  --lb-accent-gradient: linear-gradient(90deg, #2b89bc 0%, #236a95 55%, #1d5478 100%);
  position: relative;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid rgba(var(--lb-primary-rgb), 0.16);
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 6px 24px rgba(15, 23, 42, 0.06);
}

.lucky-broadcast-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--lb-accent-gradient);
}

.lucky-broadcast-card.theme-sea-salt {
  --lb-primary: #287eae;
  --lb-primary-dark: #1d5d84;
  --lb-primary-rgb: 40, 126, 174;
  --lb-accent-gradient: linear-gradient(90deg, #2b89bc 0%, #236a95 55%, #1d5478 100%);
}

.lucky-broadcast-card.theme-jade {
  --lb-primary: var(--theme-primary, #15776c);
  --lb-primary-dark: var(--theme-primary-dark, #114f49);
  --lb-primary-rgb: var(--theme-primary-rgb, 18, 103, 93);
  --lb-accent-gradient: linear-gradient(90deg, #178074 0%, #12675d 55%, #114f49 100%);
}

.lucky-broadcast-card.theme-purple {
  --lb-primary: var(--theme-primary, #667eea);
  --lb-primary-dark: var(--theme-primary-dark, #764ba2);
  --lb-primary-rgb: var(--theme-primary-rgb, 102, 126, 234);
  --lb-accent-gradient: var(--theme-btn-gradient, linear-gradient(90deg, #667eea 0%, #764ba2 100%));
}

.lucky-broadcast-card.theme-dynamic {
  --lb-primary: var(--theme-primary, #047857);
  --lb-primary-dark: var(--theme-primary-dark, #065f46);
  --lb-primary-rgb: var(--theme-primary-rgb, 4, 120, 87);
  --lb-accent-gradient: var(
    --theme-btn-gradient,
    linear-gradient(90deg, var(--theme-primary, #047857) 0%, var(--theme-primary-dark, #065f46) 100%)
  );
}

.lucky-broadcast-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f4f8;
}

.lucky-broadcast-title-group h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #111827;
  letter-spacing: 0.01em;
}

.lucky-broadcast-meta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: #8c96a5;
  white-space: nowrap;
}

.broadcast-refresh-btn {
  color: #8c96a5;
  padding: 0 4px;
  border-radius: 6px;
  transition: color 0.2s ease, background-color 0.2s ease;
}

.broadcast-refresh-btn:hover {
  color: var(--lb-primary);
  background: rgba(var(--lb-primary-rgb), 0.08);
}

.lucky-broadcast-list {
  max-height: 460px;
  overflow-y: auto;
  padding-right: 4px;
  margin-top: 4px;
}

.lucky-broadcast-list::-webkit-scrollbar {
  width: 5px;
}

.lucky-broadcast-list::-webkit-scrollbar-thumb {
  background: #d8dee8;
  border-radius: 999px;
}

.lucky-broadcast-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 8px;
  border-bottom: 1px solid #f3f5f8;
  border-radius: 8px;
  transition: background-color 0.2s ease;
}

.lucky-broadcast-row.is-grand-row {
  background: linear-gradient(90deg, rgba(254, 243, 199, 0.45) 0%, rgba(255, 251, 235, 0.22) 100%);
  border-bottom-color: rgba(245, 158, 11, 0.16);
}

.lucky-broadcast-row:last-child {
  border-bottom: none;
}

.broadcast-row-left {
  min-width: 0;
}

.broadcast-user-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.broadcast-username {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.grand-prize-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
  border: 1px solid rgba(217, 119, 6, 0.22);
  color: #b45309;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
}

.broadcast-time {
  margin-top: 4px;
  font-size: 12px;
  color: #8c96a5;
  font-variant-numeric: tabular-nums;
}

.broadcast-row-right {
  flex-shrink: 0;
  text-align: right;
}

.broadcast-reward {
  font-size: 16px;
  font-weight: 700;
  color: #15803d;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.broadcast-reward.is-grand-reward {
  color: #16a34a;
}

.lucky-broadcast-empty {
  padding: 40px 12px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
}
</style>
