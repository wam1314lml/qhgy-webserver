<template>
  <div class="market-account-picker">
    <label class="market-account-label">
      <span>{{ label }}</span>
      <select
        :aria-label="label"
        :value="modelValue"
        :disabled="disabled"
        @change="emit('update:modelValue', Number(($event.target as HTMLSelectElement).value))"
      >
        <option :value="0">{{ placeholder }}</option>
        <option v-for="account in filteredAccounts" :key="account.id" :value="account.id">
          {{ account.label }} · {{ account.serverId }}区 · {{ marketPlatformName(account.platform) }}
        </option>
      </select>
    </label>
    <div class="account-channel-filters" role="group" :aria-label="label + '渠道筛选'">
      <button
        v-for="item in categories"
        :key="item.value"
        type="button"
        :aria-label="label + '渠道：' + item.label"
        :aria-pressed="channel === item.value"
        :class="{ selected: channel === item.value }"
        :disabled="disabled"
        @click="selectChannel(item.value)"
      >
        {{ item.label }} <span>{{ item.count }}</span>
      </button>
    </div>
    <p v-if="!filteredAccounts.length" class="account-filter-empty">该渠道分组暂无账号。</p>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  MARKET_CHANNELS,
  marketChannel,
  marketPlatformName,
  type MarketAccount,
} from '../utils/flowerMarket'

const props = defineProps<{
  modelValue: number
  accounts: MarketAccount[]
  label: string
  placeholder: string
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
type Channel = number | 'all'
const channel = ref<Channel>('all')
const categories = computed(() => [
  { value: 'all' as Channel, label: '全部', count: props.accounts.length },
  ...MARKET_CHANNELS.map((item) => ({
    ...item,
    count: props.accounts.filter((a) => marketChannel(a.platform) === item.value).length,
  })),
])
const filteredAccounts = computed(() =>
  props.accounts.filter((a) => channel.value === 'all' || marketChannel(a.platform) === channel.value),
)
function selectChannel(value: Channel) {
  if (props.disabled) return
  channel.value = value
  if (props.modelValue && !filteredAccounts.value.some((a) => a.id === props.modelValue)) {
    emit('update:modelValue', 0)
  }
}
// 恢复原报价时，让其买家仍在当前分类内；不会替换已受理订单的账号。
watch(
  () => props.modelValue,
  (value) => {
    const selected = props.accounts.find((a) => a.id === value)
    if (selected && channel.value !== 'all' && marketChannel(selected.platform) !== channel.value) {
      channel.value = 'all'
    }
  },
)
</script>
<style scoped>
.market-account-picker{min-width:0;width:100%;display:flex;align-items:flex-end;flex-wrap:wrap;gap:12px 18px}
.account-channel-filters{display:flex;flex-wrap:wrap;align-items:center;gap:4px;flex:1 1 360px;margin:0 0 4px;min-width:0}
.account-channel-filters button{font:inherit;font-size:11px;padding:3px 8px;border:1px solid transparent;border-radius:16px;background:transparent;color:var(--market-muted,#62786c);cursor:pointer;transition:background-color .15s,color .15s}
.account-channel-filters button:hover:not(:disabled){background:#edf4ee;color:var(--market-jade,#007f58)}
.account-channel-filters button.selected{border-color:transparent;background:var(--market-mint,#e4f8ec);color:var(--market-jade,#007f58)}
.account-channel-filters button:disabled{cursor:not-allowed;opacity:.55}
.account-channel-filters button span{margin-left:2px;opacity:.75;font-size:10px}
.market-account-picker .market-account-label{display:flex;flex-direction:column;gap:4px;min-width:0;flex:0 1 350px}
.market-account-label>span{font-size:11px;color:var(--market-muted,#62786c)}
.market-account-picker .market-account-label select{box-sizing:border-box;width:100%;min-width:0;padding:8px 30px 8px 10px;border:1px solid var(--market-line,#d2e0d7);border-radius:8px;background:var(--market-paper,#fcfffd);color:var(--market-forest,#173e33);font:inherit;font-size:13px;font-weight:550;min-height:38px}
.account-filter-empty{font-size:12px;color:var(--market-muted,#62786c);margin:0;flex-basis:100%}
@media(max-width:600px){.market-account-picker{gap:9px}.market-account-picker .market-account-label{flex-basis:100%}.account-channel-filters{margin:0;gap:3px;flex-basis:100%}.account-channel-filters button{padding:2px 7px;font-size:11px}}
@media(prefers-reduced-motion:reduce){.account-channel-filters button{transition:none}}
</style>
