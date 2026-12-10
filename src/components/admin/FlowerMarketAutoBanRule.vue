<template>
  <section class="auto-ban-rule" aria-label="自动封禁规则">
    <strong>交易顶号自动封禁</strong>
    <span v-if="saved" class="saved-rule">
      已保存：{{
        saved.enabled
          ? '每天超过 ' + saved.dailyLimit + ' 次，封禁 ' + saved.durationDays + ' 天'
          : '已关闭'
      }}
    </span>
    <p>按北京时间自然日累计同一网站用户全部果园的交易顶号；普通断线、超时不计入。</p>
    <div v-if="rule" class="rule-fields">
      <label>
        自动封禁
        <a-switch v-model:checked="rule.enabled" aria-label="自动封禁开关" :disabled="busy" />
      </label>
      <label>
        每天超过
        <a-input-number
          v-model:value="rule.dailyLimit"
          :min="0"
          :max="10000"
          :precision="0"
          aria-label="每日顶号次数上限"
          :disabled="busy"
        />
        次
      </label>
      <label>
        封禁
        <a-input-number
          v-model:value="rule.durationDays"
          :min="1"
          :max="365"
          :precision="0"
          aria-label="固定封禁天数"
          :disabled="busy"
        />
        天
      </label>
      <a-button type="primary" :loading="saving" :disabled="loading" @click="save">保存规则</a-button>
      <a-button :disabled="busy" @click="load">重新读取规则</a-button>
    </div>
    <a-button v-else :loading="loading" @click="load">读取自动封禁规则</a-button>
    <p v-if="rule" class="explanation">
      {{
        rule.enabled
          ? '开启后，第 ' +
            (Number(rule.dailyLimit) + 1) +
            ' 次触发，封禁从触发时起持续 ' +
            rule.durationDays +
            ' 天，到期自动解封。'
          : '自动封禁已关闭（修改后需保存）。'
      }}同一用户每天最多自动封禁一次，管理员可提前解封。更改规则不调整已有封禁，到期也不会自动上架商品。
    </p>
    <a-alert v-if="error" type="error" :message="error" show-icon />
  </section>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../../utils/axios'

const props = defineProps<{ token: string }>()
interface Rule {
  enabled: boolean
  dailyLimit: number | null
  durationDays: number | null
  version: number
}
const rule = ref<Rule | null>(null)
const saved = ref<Rule | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const busy = computed(() => loading.value || saving.value)
let alive = true
let generation = 0
const options = () => ({ headers: { Authorization: 'Bearer ' + props.token }, handleErrorLocally: true })
const unpack = (r: any) => {
  if (r.data?.success !== true) throw Error(r.data?.message || '请求失败')
  return r.data.data
}
const errorText = (e: any) => e.response?.data?.message || e.message || '请求失败'

async function load() {
  if (saving.value) return
  const id = ++generation
  loading.value = true
  error.value = ''
  try {
    const result = unpack(await axios.get('/api/admin/flower-market/auto-ban-rule', options()))
    if (alive && id === generation) {
      rule.value = { ...result }
      saved.value = { ...result }
    }
  } catch (e) {
    if (alive && id === generation) error.value = errorText(e)
  } finally {
    if (alive && id === generation) loading.value = false
  }
}

async function save() {
  if (busy.value || !rule.value) return
  if (
    !Number.isInteger(rule.value.dailyLimit) ||
    rule.value.dailyLimit! < 0 ||
    rule.value.dailyLimit! > 10000 ||
    !Number.isInteger(rule.value.durationDays) ||
    rule.value.durationDays! < 1 ||
    rule.value.durationDays! > 365
  ) {
    error.value = '次数须为 0–10000 的整数，封禁天数须为 1–365 的整数'
    return
  }
  const id = ++generation
  saving.value = true
  error.value = ''
  try {
    const result = unpack(
      await axios.put('/api/admin/flower-market/auto-ban-rule', { ...rule.value }, options()),
    )
    if (alive && id === generation) {
      rule.value = { ...result }
      saved.value = { ...result }
      message.success('自动封禁规则已保存')
    }
  } catch (e) {
    if (alive && id === generation) error.value = errorText(e)
  } finally {
    if (alive && id === generation) saving.value = false
  }
}

watch(
  () => props.token,
  () => {
    ++generation
    rule.value = null
    saved.value = null
    saving.value = false
    void load()
  },
)
onMounted(load)
onBeforeUnmount(() => {
  alive = false
  ++generation
})
</script>
<style scoped>
.saved-rule{display:block;font-size:12px;color:#047857;margin:4px 0}.auto-ban-rule{padding:12px;background:#f6f8fa;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px}.auto-ban-rule p{font-size:12px;color:#64748b;line-height:1.6;margin:6px 0}.rule-fields{display:flex;align-items:center;flex-wrap:wrap;gap:12px}.rule-fields label{display:flex;align-items:center;gap:6px}.rule-fields :deep(.ant-input-number){width:86px}.explanation{margin-top:10px!important}
</style>
