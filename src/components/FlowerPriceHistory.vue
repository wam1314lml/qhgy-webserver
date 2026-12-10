<template>
  <a-modal
    class="flower-market-surface price-history-modal"
    :open="!!target"
    title="成交行情"
    :footer="null"
    :width="600"
    centered
    @cancel="emit('close')"
  >
    <div class="history-flower">
      <FruitImage :fruit-id="flowerId" :size="28" />
      <select
        v-if="target && target.flowers.length > 1"
        v-model.number="flowerId"
        aria-label="选择行情水果"
      >
        <option v-for="flower in target.flowers" :key="flower.id" :value="flower.id">
          {{ flower.name }}
        </option>
      </select>
      <strong v-else>{{ flowerName }}</strong>
      <span v-if="data">{{ channelName }} · 每组 {{ data.groupSize }} 个</span>
    </div>
    <p v-if="loading" class="history-state" role="status">正在读取成交行情…</p>
    <div v-else-if="error" class="history-state" role="alert">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="read">重新读取</button>
    </div>
    <template v-else-if="data">
      <div v-if="data.groups" class="history-latest">
        <div>
          <small>近7日最近成交</small>
          <p><b>{{ historyPrice(data.latest?.price) }}</b> 果贸币 / 组</p>
        </div>
        <time>{{ dateTime(data.latest?.confirmedAt) }}</time>
      </div>
      <p v-else class="history-state">该水果在此渠道池近7日暂无确认成交。</p>
      <div class="history-stats">
        <div><small>最低</small><b>{{ historyPrice(data.lowest) }}</b></div>
        <div><small>最高</small><b>{{ historyPrice(data.highest) }}</b></div>
        <div><small>成交均价</small><b>{{ historyPrice(data.average) }}</b></div>
        <div><small>成交组数</small><b>{{ data.groups.toLocaleString('zh-CN') }}</b></div>
      </div>
      <template v-if="data.groups">
        <p class="history-chart-label">近7日 · 每日平均成交价 <span>果贸币 / 组</span></p>
        <svg
          class="history-chart"
          viewBox="0 0 520 140"
          role="img"
          aria-label="近7日每日平均成交价走势，无成交日期留空"
        >
          <path d="M24 20H496 M24 70H496 M24 120H496" class="history-grid" />
          <path v-for="(path, i) in chart.paths" :key="i" :d="path" class="history-line" />
          <template v-for="(point, i) in chart.points" :key="point.day.date">
            <circle
              v-if="point.visible"
              :cx="point.x"
              :cy="point.y"
              :r="i === selectedDay ? 5 : 3"
              class="history-point"
            />
          </template>
        </svg>
        <div class="history-days">
          <button
            v-for="(day, i) in data.days"
            :key="day.date"
            type="button"
            :class="{ selected: selectedDay === i }"
            :aria-pressed="selectedDay === i"
            :aria-label="`${day.date}，${day.groups ? '均价' + historyPrice(day.average) + '果贸币，成交' + day.groups + '组' : '无成交'}`"
            @click="selectedDay = i"
          >
            {{ day.date.slice(5).replace('-', '/') }}
          </button>
        </div>
        <p class="history-day-detail" role="status">
          <template v-if="dayDetail?.groups">
            {{ dayDetail.date.slice(5).replace('-', '/') }} · 均价
            {{ historyPrice(dayDetail.average) }} · {{ historyPrice(dayDetail.lowest) }}–{{
              historyPrice(dayDetail.highest)
            }}
            果贸币 · 成交 {{ dayDetail.groups }} 组
          </template>
          <template v-else>{{ dayDetail?.date.slice(5).replace('-', '/') }} · 当日无确认成交</template>
        </p>
      </template>
      <p class="history-note">
        按北京时间统计近7日（含今天）。仅计本站同渠道池已确认成交的部分，均价按成交组数加权；无成交日期留空。价格为果贸币，不含游戏金币。
      </p>
      <p class="history-update">
        更新于 {{ dateTime(data.generatedAt) }} · 行情最多缓存10分钟，仅供定价参考
      </p>
    </template>
  </a-modal>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import FruitImage from './FruitImage.vue'
import type { MarketClient } from '../utils/flowerQuote'
import { MARKET_CHANNELS, marketData, marketError } from '../utils/flowerMarket'
import {
  historyChart,
  historyPrice,
  type FlowerPriceHistory,
  type PriceHistoryTarget,
} from '../utils/flowerPriceHistory'

const props = defineProps<{
  target: PriceHistoryTarget | null
  api: MarketClient
  active: () => boolean
}>()
const emit = defineEmits<{ close: [] }>()
const flowerId = ref(0)
const loading = ref(false)
const error = ref('')
const data = ref<FlowerPriceHistory | null>(null)
const selectedDay = ref(6)
let generation = 0
let alive = true

const flowerName = computed(
  () => props.target?.flowers.find((f) => f.id === flowerId.value)?.name || '',
)
const channelName = computed(
  () => MARKET_CHANNELS.find((c) => c.value === data.value?.channel)?.label || '同渠道池',
)
const chart = computed(() => historyChart(data.value?.days || []))
const dayDetail = computed(() => data.value?.days[selectedDay.value])

function dateTime(ms?: number) {
  return ms
    ? new Date(ms).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
}

async function read() {
  const request = ++generation
  const target = props.target
  const id = flowerId.value
  data.value = null
  error.value = ''
  loading.value = false
  if (!target || !id || !props.active() || !alive) return
  loading.value = true
  const current = () =>
    alive && props.active() && request === generation && props.target === target && flowerId.value === id
  try {
    const result = marketData<FlowerPriceHistory>(
      await props.api.get('/api/flower-market/price-history', {
        params: { accountId: target.accountId, flowerId: id },
        handleErrorLocally: true,
      }),
    )
    if (!current()) return
    if (
      result.flowerId !== id ||
      result.groupSize !== 25 ||
      !Array.isArray(result.days) ||
      result.days.length !== 7
    ) {
      throw new Error('行情数据异常，请重新读取')
    }
    data.value = result
    const last = result.days.map((d) => d.groups > 0).lastIndexOf(true)
    selectedDay.value = last >= 0 ? last : 6
  } catch (e) {
    if (current()) error.value = marketError(e)
  } finally {
    if (current()) loading.value = false
  }
}

watch(
  () => props.target,
  (target) => {
    flowerId.value = target?.flowers[0]?.id || 0
  },
  { flush: 'sync', immediate: true },
)
watch(
  [() => props.target, flowerId],
  () => {
    void read()
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  alive = false
  generation++
})
</script>
<style scoped>
.history-flower{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14px}
.history-flower strong{overflow-wrap:anywhere}.history-flower span{font-size:11px;color:#72817d;flex-shrink:0}
.history-flower select{min-width:0;max-width:65%;padding:6px 8px;border:1px solid #dbe8e1;border-radius:8px;background:white;color:inherit;font-size:14px}
.history-state{padding:22px 8px;text-align:center;color:#73827c;font-size:13px}
.history-latest{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px;padding:12px 14px;border-radius:10px;background:#f5faf6}
.history-latest small{color:var(--market-muted,#62786c);font-size:12px}.history-latest p{margin:2px 0 0;font-size:12px}.history-latest b{font-size:26px;font-weight:650;color:var(--market-jade,#007f58)}.history-latest time{color:var(--market-muted,#62786c);font-size:11px}
.history-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:14px 0}
.history-stats div{display:grid;gap:3px;text-align:center;border-right:1px solid #eaf0ec}.history-stats div:last-child{border-right:0}
.history-stats small{font-size:11px;color:#72817d}.history-stats b{font-size:13px;overflow-wrap:anywhere}
.history-chart-label{display:flex;justify-content:space-between;margin:16px 0 0;font-size:12px;color:#667970}
.history-chart-label span{font-size:11px}.history-chart{display:block;width:100%;height:auto;max-height:150px;overflow:visible}
.history-grid{stroke:#e1ebe3;stroke-width:1;fill:none}.history-line{stroke:var(--market-jade,#007f58);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;fill:none}
.history-point{fill:var(--market-jade,#007f58);stroke:white;stroke-width:1.5}.history-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px}
.history-days button{border:0;border-radius:5px;background:transparent;color:#7b8983;padding:6px 0;font-size:11px;cursor:pointer}
.history-days button.selected{background:var(--market-mint,#e4f8ec);color:var(--market-jade,#007f58)}.history-days button:focus-visible{outline:2px solid var(--market-jade,#007f58);outline-offset:2px}
.history-day-detail{min-height:32px;margin:6px 0 0;padding:7px;border-radius:6px;background:#fafbf9;color:#64776d;font-size:11px}
.history-note,.history-update{font-size:11px;line-height:1.65;color:#87928e;margin:12px 0 0}.history-update{margin-top:4px}
@media(max-width:400px){.history-flower{flex-wrap:wrap;gap:5px}.history-flower select{max-width:100%;width:100%}.history-latest b{font-size:20px}.history-latest{padding:9px}.history-stats{gap:3px}.history-stats b{font-size:12px}}
</style>
