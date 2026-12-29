<template>
  <section class="invite-reward-rules" aria-label="邀请充值奖励规则" :aria-busy="loading">
    <div class="rules-heading">
      <h4>邀请充值奖励</h4>
      <button type="button" class="reload-rules" :disabled="loading" @click="load">刷新规则</button>
    </div>
    <p v-if="loading" class="rules-status" role="status">正在读取奖励规则...</p>
    <p v-else-if="error" class="rules-error" role="alert">{{ error }}</p>
    <template v-else-if="rules">
      <ol v-if="rules.enabled" class="reward-steps">
        <li>好友前 <strong>{{ rules.firstOrderCount }}</strong> 次符合条件的在线充值或付费卡密兑换，每笔赠送邀请人 <strong>{{ rules.rewardPoints }}</strong> 配额。</li>
        <li>该好友的前 {{ rules.firstOrderCount }} 次扩展奖励发完后，在线充值按套餐设置赠点，付费卡密兑换每满 15 配额赠送 1 点（如 30 配额赠 2 点、60 配额赠 4 点，不足 15 配额不赠）。</li>
      </ol>
      <p v-else class="rules-status">当前扩展奖励未开启，好友在线充值按套餐设置赠点，付费卡密兑换每满 15 配额赠送 1 点（如 30 配额赠 2 点、60 配额赠 4 点，不足 15 配额不赠）。</p>
      <div v-if="rules.packageRewards.length" class="package-rewards">
        <p class="package-heading">当前套餐返点：</p>
        <p v-for="pkg in rules.packageRewards" :key="pkg.packageId" class="package-rule">
          购买 <strong>{{ pkg.rechargePoints }}</strong> 配额套餐<span v-if="rules.packageRewards.length > 1">（{{ pkg.name }}）</span>，每笔赠送邀请人 <strong>{{ pkg.rewardPoints }}</strong> 配额。
        </p>
      </div>
      <p v-else class="rules-status">当前没有配置赠点的在线套餐。</p>
      <p class="rules-note">适用于正常启用的普通用户邀请人。每位好友单独累计已成功发放的扩展奖励次数，在线充值和付费卡密共用次数，扩展奖励与固定返点不叠加。卡密须非福利且面值大于 0，成功兑换后才参与。</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import axios from '../utils/axios'

interface RewardRules {
  enabled: boolean
  firstOrderCount: number
  rewardPoints: number
  packageRewards: Array<{ packageId: number; name: string; rechargePoints: number; rewardPoints: number }>
}
const rules = ref<RewardRules | null>(null)
const loading = ref(false)
const error = ref('')
async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const { data } = await axios.get('/api/invite/reward-rules', { handleErrorLocally: true })
    if (!data.success || !data.data) throw new Error('读取失败')
    rules.value = data.data
  } catch {
    rules.value = null
    error.value = '奖励规则暂时无法加载，请点击“刷新规则”重试。'
  } finally { loading.value = false }
}
onMounted(load)
</script>

<style scoped>
.invite-reward-rules { margin: 0 0 20px; padding: 16px 18px; border: 1px solid rgba(102, 126, 234, 0.16); border-radius: 10px; background: rgba(102, 126, 234, 0.05); color: #344256; font-size: 14px; line-height: 1.9; overflow-wrap: anywhere; }
.rules-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.rules-heading h4 { margin: 0; font-size: 14px; font-weight: 600; }
.reload-rules { border: 0; padding: 0; background: transparent; color: #5365c3; cursor: pointer; font: inherit; font-size: 12px; }
.reload-rules:disabled { opacity: 0.5; cursor: wait; }
.reward-steps { margin: 0; padding-left: 22px; }
.reward-steps li + li { margin-top: 4px; }
.invite-reward-rules strong { color: #5365c3; font-weight: 600; }
.package-rewards { margin-top: 10px; }
.package-heading, .package-rule, .rules-status, .rules-error { margin: 0; }
.package-heading { font-weight: 500; }
.rules-note { margin: 10px 0 0; color: #737c8c; font-size: 12px; line-height: 1.8; }
.rules-error { color: #a34137; }
@media (max-width: 480px) { .invite-reward-rules { padding: 12px; } }
</style>
