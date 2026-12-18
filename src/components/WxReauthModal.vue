<template>
  <div class="wx-reauth-content">
    <div class="wx-limit-notice">
      <p>微信扫码登陆官方已限制，请前往网页左下角菜单栏加入QQ群联系客服删除角色恢复成配额</p>
      <p>请微信小程序用户转为手机号+验证码登陆，链接在下面，转好后请选择手机验证码渠道登陆</p>
      <a
        class="wx-limit-link"
        href="https://www.kdocs.cn/l/ckrF2rxSlmok"
        target="_blank"
        rel="noopener noreferrer"
      >
        https://www.kdocs.cn/l/ckrF2rxSlmok
      </a>
    </div>
    <div class="action-row">
      <a-button :loading="canceling" @click="emit('cancel')">取消</a-button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  phase: 'prompt' | 'starting' | 'scanning' | 'expired' | 'error'
  qrImage: string
  scanStatus: string
  errorMessage: string
  errorJson?: string
  channel: '' | 'appstore' | 'qbbrowser'
  area: string
  proxyLabel?: string
  canceling: boolean
}>()

const emit = defineEmits<{
  start: []
  cancel: []
  'change-channel': [value: '' | 'appstore' | 'qbbrowser']
  'change-area': [value: string]
}>()
</script>

<style scoped>
.wx-reauth-content {
  padding: 8px 0 4px;
  text-align: center;
}

.wx-limit-notice {
  margin-bottom: 18px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  color: #333;
  font-size: 13px;
  line-height: 1.7;
  text-align: left;
}

.wx-limit-notice p {
  margin: 0 0 8px;
}

.wx-limit-link {
  display: inline-block;
  color: #1677ff;
  word-break: break-all;
  text-decoration: underline;
}

.wx-limit-link:hover {
  color: #4096ff;
}

.action-row {
  display: flex;
  justify-content: center;
  gap: 12px;
}
</style>
