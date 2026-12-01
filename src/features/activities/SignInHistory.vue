<template>
  <button v-if="ended" type="button" class="signin-history-toggle" :disabled="busy" :aria-expanded="expanded" :aria-controls="`signin-history-${activity.id}`" @click="expanded = !expanded">
    <span class="signin-history-icon" :class="{ pending: pending > 0 }"><GiftFilled v-if="pending" /><HistoryOutlined v-else /></span>
    <span class="signin-history-copy">
      <span class="signin-history-label">历史签到 · 第 {{ activity.id }} 期 · 已结束</span>
      <strong>{{ activity.title }}</strong>
      <span>活动时间：{{ formatActivityTime(activity.startAt) }} — {{ formatActivityTime(activity.endAt) }}（北京时间）</span>
      <span :class="{ 'signin-history-pending': pending > 0 }" aria-live="polite">{{ hint }}</span>
    </span>
    <span class="signin-history-action">{{ expanded ? '收起' : '展开' }}<DownOutlined :class="{ expanded }" /></span>
  </button>
  <div v-if="ended && expanded" :id="`signin-history-${activity.id}`"><slot /></div>
  <slot v-else-if="!ended" />
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { DownOutlined, GiftFilled, HistoryOutlined } from '@ant-design/icons-vue'
import { formatActivityTime } from './api'
import type { ActivityView } from './types'
const props = defineProps<{ activity: ActivityView; busy?: boolean }>()
const expanded = ref(false)
const ended = computed(() => props.activity.type === 'sign_in' && props.activity.status === 'ended')
const earned = computed(() => props.activity.rewardStates.filter(state => state.achieved ?? (state.eligible || state.claimed)))
const pending = computed(() => earned.value.filter(state => !state.claimed).length)
const hint = computed(() => pending.value
  ? `还有 ${pending.value} 份签到奖励未领取${props.activity.enabled ? '，展开领取' : '，已暂停领奖'}`
  : earned.value.length ? '签到奖励已全部领取' : '无达标未领的签到奖励')
</script>
<style scoped>
.signin-history-toggle { display: flex; align-items: center; gap: 18px; width: 100%; padding: 24px 28px; border: 0; background: #fbfcf9; color: #304e43; text-align: left; font: inherit; cursor: pointer; }
.signin-history-toggle:disabled { cursor: wait; }
.signin-history-toggle:focus-visible { outline: 3px solid #a98a43; outline-offset: -4px; border-radius: 18px; }
.signin-history-icon { display: grid; place-items: center; flex-shrink: 0; width: 48px; height: 48px; border-radius: 14px; font-size: 25px; background: #eef2ec; color: #81917e; }
.signin-history-icon.pending { color: #a8730b; background: #fff1cc; }
.signin-history-copy { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 7px; overflow-wrap: anywhere; font-size: 12px; line-height: 1.8; color: #6d7f74; }
.signin-history-copy strong { color: #304e43; font-size: 18px; font-weight: 600; }
.signin-history-label { font-size: 11px; }
.signin-history-pending { color: #96620a; font-weight: 600; }
.signin-history-action { display: inline-flex; align-items: center; flex-shrink: 0; gap: 8px; font-size: 12px; }
.signin-history-action .expanded { transform: rotate(180deg); }
@media (hover: hover) and (pointer: fine) { .signin-history-toggle:hover:not(:disabled) { background: #f5f7ef; } }
@media (max-width: 480px) {
  .signin-history-toggle { padding: 18px 16px; gap: 12px; flex-wrap: wrap; align-items: flex-start; }
  .signin-history-icon { width: 38px; height: 40px; font-size: 22px; }
  .signin-history-copy { flex-basis: calc(100% - 50px); }
  .signin-history-copy strong { font-size: 16px; }
  .signin-history-action { margin-left: auto; }
}
</style>
