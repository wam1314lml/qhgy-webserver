<template>
  <div class="recharge-invite-extension">
    <a-alert v-if="error" :message="error" type="error" show-icon />
    <a-card title="充值增点扩展" :loading="loading">
      <template #extra>
        <a-button :loading="loading" :disabled="saving" @click="load">刷新</a-button>
      </template>
      <a-alert class="scope-notice" type="info" show-icon message="在线充值和付费卡密兑换参与"
        description="奖励发给正常启用的普通用户邀请人。非福利且面值大于 0 的卡密成功兑换后参与；agent3、VIP 等角色不领取本扩展奖励。" />
      <template v-if="settings">
        <p class="current-status">
          当前状态：<a-tag :color="settings.enabled ? 'green' : 'default'">{{ settings.enabled ? '已开启' : '已关闭' }}</a-tag>
          <span v-if="settings.enabled">每位好友前 {{ settings.firstOrderCount }} 次奖励，每次 {{ settings.rewardPoints }} 配额</span>
        </p>
        <a-form layout="vertical" :model="form" class="settings-form" @finish="save">
          <a-form-item label="启用充值增点扩展">
            <a-switch v-model:checked="form.enabled" :disabled="saving" checked-children="开启" un-checked-children="关闭" />
          </a-form-item>
          <div class="number-fields">
            <a-form-item label="前几单赠送" required>
              <a-input-number v-model:value="form.firstOrderCount" :min="1" :max="10000" :precision="0"
                :disabled="saving" addon-after="单" style="width: 100%" />
            </a-form-item>
            <a-form-item label="每单赠送配额" required>
              <a-input-number v-model:value="form.rewardPoints" :min="1" :max="1000000" :precision="0"
                :disabled="saving" addon-after="点" style="width: 100%" />
            </a-form-item>
          </div>
          <a-form-item>
            <a-button type="primary" html-type="submit" :loading="saving" :disabled="loading">保存设置</a-button>
          </a-form-item>
        </a-form>
        <div class="rule-preview">
          <h4>规则预览（保存后生效）</h4>
          <template v-if="form.enabled">
            <p>每位好友前 {{ form.firstOrderCount ?? 'X' }} 次符合条件的在线充值或卡密兑换，每笔向邀请人赠送 {{ form.rewardPoints ?? '指定' }} 配额，同一笔不叠加固定返点。</p>
            <p>该好友的扩展奖励次数用完后，在线充值按套餐固定返点赠送，卡密兑换按每满 15 配额赠送 1 点（如 30 配额赠 2 点、60 配额赠 4 点，不足 15 配额不赠）。</p>
          </template>
          <p v-else>关闭后，在线充值按套餐固定返点赠送，卡密兑换按每满 15 配额赠送 1 点（如 30 配额赠 2 点、60 配额赠 4 点，不足 15 配额不赠）。</p>
        </div>
        <ul class="help-text">
          <li>每位好友单独计数，只累计实际发放成功的扩展奖励。以前充值过的好友也可以参与。</li>
          <li>在线充值和付费卡密共用次数；一笔支付订单或一张成功兑换的卡密计一次。福利卡和零面值卡不参与。</li>
          <li>关闭、重新开启或修改配置均保留已发次数；后续订单按保存后的次数上限和奖励额度判断。</li>
        </ul>
      </template>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../../utils/axios'

interface Settings { enabled: boolean; firstOrderCount: number; rewardPoints: number }
const props = defineProps<{ token: string }>()
const settings = ref<Settings | null>(null)
const form = reactive<{ enabled: boolean; firstOrderCount: number | null; rewardPoints: number | null }>({
  enabled: false, firstOrderCount: 2, rewardPoints: 7,
})
const loading = ref(false), saving = ref(false), error = ref('')
const endpoint = '/api/admin/recharge-invite-extension/settings'
const authOptions = () => ({ headers: { Authorization: `Bearer ${props.token}` }, handleErrorLocally: true })
const errorMessage = (e: any) => e.response?.data?.message || e.message || '请求失败，请稍后重试'
function apply(value: Settings) { settings.value = { ...value }; Object.assign(form, value) }
async function load() {
  if (loading.value || saving.value) return
  loading.value = true; error.value = ''
  try {
    const { data } = await axios.get(endpoint, authOptions())
    if (!data.success) throw new Error(data.message || '读取设置失败')
    apply(data.data)
  } catch (e) { error.value = errorMessage(e) }
  finally { loading.value = false }
}
async function save() {
  if (loading.value || saving.value || !settings.value) return
  if (!Number.isInteger(form.firstOrderCount) || !form.firstOrderCount || form.firstOrderCount < 1 || form.firstOrderCount > 10000
      || !Number.isInteger(form.rewardPoints) || !form.rewardPoints || form.rewardPoints < 1 || form.rewardPoints > 1000000) {
    error.value = '订单数请输入 1 至 10000 的整数，奖励配额请输入 1 至 1000000 的整数'
    return
  }
  saving.value = true; error.value = ''
  try {
    const { data } = await axios.put(endpoint, { ...form }, authOptions())
    if (!data.success) throw new Error(data.message || '保存设置失败')
    apply(data.data); message.success('充值增点扩展设置已保存')
  } catch (e) { error.value = errorMessage(e) }
  finally { saving.value = false }
}
onMounted(load)
</script>

<style scoped>
.recharge-invite-extension { display: grid; gap: 20px; }
.scope-notice { margin-bottom: 24px; }
.current-status { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
.settings-form { max-width: 560px; }
.number-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.rule-preview { max-width: 760px; padding: 16px 20px; border: 1px solid #e8edf3; border-radius: 8px; background: #f8fafc; }
.rule-preview h4 { margin: 0 0 12px; }
.rule-preview p { margin: 8px 0; line-height: 1.8; }
.help-text { margin-top: 20px; padding-left: 20px; color: #758194; line-height: 1.9; font-size: 13px; }
@media (max-width: 480px) { .number-fields { grid-template-columns: 1fr; gap: 0; } }
</style>
