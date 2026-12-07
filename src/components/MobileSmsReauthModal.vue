<template>
  <a-modal
    :open="open"
    title="手机验证码重新认证（更新 Token）"
    :footer="null"
    :mask-closable="false"
    :width="520"
    centered
    @cancel="handleClose"
  >
    <div class="mobile-reauth-content">
      <div class="target-summary">
        <div>
          目标账号：<strong>{{ accountName || '当前账号' }}</strong>
          <span v-if="serverName" class="target-server">（{{ serverName }}）</span>
        </div>
        <p class="target-hint">
          重新通过手机验证码登录只会刷新该账号的登录 Token，不会新增或删除游戏账号。
        </p>
      </div>

      <a-steps :current="step === 'verify' ? 0 : 1" size="small" class="reauth-steps">
        <a-step title="手机验证" />
        <a-step title="选择账号更新" />
      </a-steps>

      <!-- 步骤 1：发送并校验短信验证码 -->
      <div v-if="step === 'verify'" class="step-body">
        <a-form layout="vertical">
          <a-form-item label="手机号">
            <div class="code-row">
              <a-input
                v-model:value.trim="mobile"
                placeholder="请输入绑定该账号的 11 位手机号"
                :maxlength="11"
                size="large"
                :disabled="verifying"
              />
              <a-button
                type="primary"
                size="large"
                class="send-btn"
                :loading="sending"
                :disabled="sending || cooldown > 0 || verifying"
                @click="handleSendCode"
              >
                {{ cooldown > 0 ? `${cooldown}秒后重发` : '获取验证码' }}
              </a-button>
            </div>
          </a-form-item>
          <a-form-item label="短信验证码">
            <a-input
              v-model:value.trim="code"
              placeholder="请输入短信验证码"
              :maxlength="12"
              size="large"
              :disabled="verifying"
              @keyup.enter="handleVerifyCode"
            />
          </a-form-item>
        </a-form>
        <div class="action-row">
          <a-button :disabled="verifying" @click="handleClose">取消</a-button>
          <a-button
            type="primary"
            :loading="verifying"
            :disabled="!flowId || !code || verifying"
            @click="handleVerifyCode"
          >
            验证并获取账号
          </a-button>
        </div>
      </div>

      <!-- 步骤 2：选择对应的掌玩账号并更新 Token -->
      <div v-else class="step-body">
        <p class="select-hint">
          请选择与目标账号 <strong>{{ expectedUsername || accountName }}</strong> 对应的掌玩账号以更新 Token：
        </p>
        <a-radio-group v-model:value="selectedMemberId" class="member-list">
          <a-radio
            v-for="item in accounts"
            :key="item.memberId"
            :value="item.memberId"
            class="member-item"
          >
            <div class="member-card">
              <div class="member-main">
                <span class="member-name">{{ item.username }}</span>
                <a-tag v-if="item.matched" color="green">原绑定账号</a-tag>
                <span v-if="item.nickname && item.nickname !== item.username" class="member-nick">
                  {{ item.nickname }}
                </span>
              </div>
              <div class="member-meta">账号 ID：{{ item.memberId }}</div>
            </div>
          </a-radio>
        </a-radio-group>
        <div class="action-row">
          <a-button :disabled="confirming" @click="handleBackToVerify">重新验证</a-button>
          <a-button
            type="primary"
            :loading="confirming"
            :disabled="!selectedMemberId || confirming"
            @click="handleConfirm"
          >
            确认更新 Token
          </a-button>
        </div>
      </div>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../utils/axios'
import {
  getSafeMobileSmsError,
  normalizeMobileSmsMembers,
  type MobileSmsMember,
} from '../utils/mobileSmsLogin'

const props = defineProps<{
  open: boolean
  accountId: number
  accountName: string
  serverName?: string
}>()

const emit = defineEmits<{
  cancel: []
  success: [accountId: number]
}>()

const step = ref<'verify' | 'select'>('verify')
const mobile = ref('')
const code = ref('')
const sending = ref(false)
const verifying = ref(false)
const confirming = ref(false)
const cooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null
const flowId = ref('')
const expectedUsername = ref('')
const accounts = ref<MobileSmsMember[]>([])
const selectedMemberId = ref('')
let generation = 0

const stopCooldown = () => {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
  cooldown.value = 0
}

const startCooldown = (seconds = 60) => {
  stopCooldown()
  cooldown.value = seconds
  cooldownTimer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) stopCooldown()
  }, 1000)
}

const resetState = () => {
  generation += 1
  stopCooldown()
  step.value = 'verify'
  mobile.value = ''
  code.value = ''
  sending.value = false
  verifying.value = false
  confirming.value = false
  flowId.value = ''
  expectedUsername.value = ''
  accounts.value = []
  selectedMemberId.value = ''
}

const handleSendCode = async () => {
  if (sending.value || cooldown.value > 0 || !props.accountId) return
  const normalizedMobile = mobile.value.trim()
  if (!/^1\d{10}$/.test(normalizedMobile)) {
    message.warning('请输入正确的 11 位手机号')
    return
  }
  const currentGen = ++generation
  sending.value = true
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/reauth/send-code',
      { accountId: props.accountId, mobile: normalizedMobile },
      { timeout: 70_000, handleErrorLocally: true },
    )
    if (currentGen !== generation || !props.open) return
    if (response.data?.success && typeof response.data?.data?.flowId === 'string') {
      flowId.value = response.data.data.flowId
      const cd = Number(response.data.data.cooldownSeconds)
      startCooldown(Number.isFinite(cd) && cd > 0 ? cd : 60)
      message.success('短信验证码已发送，请查收')
    } else {
      message.error(getSafeMobileSmsError(response.data, '发送短信验证码失败'), 6)
    }
  } catch (error: any) {
    if (currentGen !== generation || !props.open) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) return
    message.error(getSafeMobileSmsError(error.response?.data, '发送短信验证码失败，请稍后重试'), 6)
  } finally {
    if (currentGen === generation) sending.value = false
  }
}

const handleVerifyCode = async () => {
  if (verifying.value) return
  if (!flowId.value) {
    message.warning('请先获取短信验证码')
    return
  }
  const trimmedCode = code.value.trim()
  if (!/^[A-Za-z0-9]{4,12}$/.test(trimmedCode)) {
    message.warning('请输入有效的短信验证码')
    return
  }
  const currentGen = generation
  verifying.value = true
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/reauth/verify-code',
      { flowId: flowId.value, code: trimmedCode },
      { timeout: 130_000, handleErrorLocally: true },
    )
    if (currentGen !== generation || !props.open) return
    code.value = ''
    if (response.data?.success) {
      const members = normalizeMobileSmsMembers(response.data.data)
      if (!members.length) {
        message.error('未查询到该手机号关联的掌玩账号', 6)
        return
      }
      expectedUsername.value = String(response.data.data?.expectedUsername || props.accountName || '')
      accounts.value = members
      const matched = members.find((item) => item.matched)
      selectedMemberId.value = matched ? matched.memberId : members[0].memberId
      step.value = 'select'
    } else {
      message.error(getSafeMobileSmsError(response.data, '短信验证码校验失败'), 6)
      if (response.data?.code === 'MOBILE_SMS_FLOW_EXPIRED') flowId.value = ''
    }
  } catch (error: any) {
    if (currentGen !== generation || !props.open) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) return
    const body = error.response?.data
    message.error(getSafeMobileSmsError(body, '短信验证码校验失败，请稍后重试'), 6)
    if (body?.code === 'MOBILE_SMS_FLOW_EXPIRED') flowId.value = ''
  } finally {
    if (currentGen === generation) verifying.value = false
  }
}

const handleConfirm = async () => {
  if (confirming.value || !flowId.value || !selectedMemberId.value) return
  const currentGen = generation
  const targetAccountId = props.accountId
  confirming.value = true
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/reauth/confirm',
      { flowId: flowId.value, memberId: selectedMemberId.value },
      { timeout: 190_000, handleErrorLocally: true },
    )
    if (currentGen !== generation || !props.open) return
    if (response.data?.success) {
      message.success(response.data.message || '手机验证码重新认证成功，已更新 Token')
      resetState()
      emit('success', targetAccountId)
    } else {
      message.error(getSafeMobileSmsError(response.data, '更新 Token 失败'), 6)
      if (response.data?.code === 'MOBILE_SMS_FLOW_EXPIRED') {
        handleBackToVerify()
      }
    }
  } catch (error: any) {
    if (currentGen !== generation || !props.open) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) return
    const body = error.response?.data
    message.error(getSafeMobileSmsError(body, '更新 Token 失败，请稍后重试'), 6)
    if (body?.code === 'MOBILE_SMS_FLOW_EXPIRED') {
      handleBackToVerify()
    }
  } finally {
    if (currentGen === generation) confirming.value = false
  }
}

const handleBackToVerify = () => {
  step.value = 'verify'
  flowId.value = ''
  code.value = ''
  accounts.value = []
  selectedMemberId.value = ''
}

const handleClose = () => {
  if (verifying.value || confirming.value) return
  resetState()
  emit('cancel')
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) resetState()
  },
)

onBeforeUnmount(() => {
  resetState()
})
</script>

<style scoped>
.mobile-reauth-content {
  padding: 4px 0;
}
.target-summary {
  padding: 10px 12px;
  margin-bottom: 16px;
  background: #f0f7ff;
  border: 1px solid #bae0ff;
  border-radius: 8px;
  font-size: 13px;
  color: #262626;
}
.target-server {
  color: #595959;
}
.target-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: #595959;
  line-height: 1.5;
}
.reauth-steps {
  margin-bottom: 18px;
}
.code-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.send-btn {
  flex-shrink: 0;
  min-width: 112px;
}
.select-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: #595959;
}
.member-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-height: 260px;
  overflow-y: auto;
  margin-bottom: 16px;
}
.member-item {
  width: 100%;
  margin: 0 !important;
  padding: 10px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 8px;
  background: #fafafa;
}
.member-item :deep(.ant-radio + span) {
  flex: 1;
  width: 100%;
}
.member-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.member-main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.member-name {
  font-weight: 600;
  font-size: 14px;
  color: #262626;
}
.member-nick {
  font-size: 12px;
  color: #52c41a;
}
.member-meta {
  font-size: 12px;
  color: #8c8c8c;
}
.action-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 12px;
}
</style>
