<template>
  <div class="wx-reauth-content">
    <div v-if="phase !== 'starting'" class="scan-options-box">
      <div class="area-row">
        <span class="area-label">授权渠道：</span>
        <a-select
          :value="channel"
          :options="WX_SCAN_CHANNEL_OPTIONS"
          :disabled="canceling"
          size="middle"
          class="area-select"
          placeholder="选择扫码授权渠道"
          @change="handleChannelChange"
        />
      </div>
      <div class="area-row">
        <span class="area-label">代理地区：</span>
        <a-select
          :value="area"
          show-search
          :options="WX_SCAN_AREA_OPTIONS"
          :filter-option="filterWxScanAreaOption"
          :disabled="canceling"
          size="middle"
          class="area-select"
          placeholder="选择扫码代理地区"
          @change="handleAreaChange"
        />
      </div>
    </div>
    <p v-if="proxyLabel && phase === 'scanning'" class="proxy-hint">
      当前代理出口：{{ proxyLabel }}
    </p>

    <template v-if="phase === 'prompt'">
      <p class="hint-text">
        检测到微信登录凭据已失效。重新认证会刷新当前账号凭据，不会新增或删除游戏账号。
      </p>
      <div class="action-row">
        <a-button :loading="canceling" @click="emit('cancel')">取消</a-button>
        <a-button type="primary" @click="emit('start')">重新认证</a-button>
      </div>
    </template>

    <template v-else-if="phase === 'starting'">
      <a-spin size="large" />
      <p class="status-text">正在尝试刷新微信登录凭据...</p>
      <div class="action-row">
        <a-button :loading="canceling" @click="emit('cancel')">取消</a-button>
      </div>
    </template>

    <template v-else-if="phase === 'scanning'">
      <p class="hint-text">请使用微信扫描二维码，并在手机上确认登录。</p>
      <div v-if="qrImage" class="qrcode-section">
        <img :src="qrImage" class="qrcode-img" alt="微信重认证二维码" />
      </div>
      <a-spin v-else size="large" />
      <p class="status-text">{{ statusText }}</p>
      <div class="action-row">
        <a-button :loading="canceling" @click="emit('cancel')">取消认证</a-button>
      </div>
    </template>

    <template v-else>
      <p :class="['failure-text', phase === 'expired' ? 'is-expired' : 'is-error']">
        {{ errorMessage || defaultFailureText }}
      </p>
      <div v-if="errorJson" class="failure-json-box">
        <div class="failure-json-title">失败返回 JSON</div>
        <pre class="failure-json">{{ errorJson }}</pre>
      </div>
      <div class="action-row">
        <a-button :loading="canceling" @click="emit('cancel')">取消</a-button>
        <a-button type="primary" @click="emit('start')">重新获取</a-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  filterWxScanAreaOption,
  WX_SCAN_AREA_OPTIONS,
  WX_SCAN_CHANNEL_OPTIONS,
} from '../utils/wxReauth'

const props = defineProps<{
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

const handleChannelChange = (value: unknown) => {
  const normalized = String(value ?? '').trim().toLowerCase()
  emit(
    'change-channel',
    normalized === 'appstore' || normalized === 'qbbrowser' ? normalized : '',
  )
}

const handleAreaChange = (value: unknown) => {
  emit('change-area', String(value ?? '').trim())
}

const statusText = computed(() => {
  const statusMap: Record<string, string> = {
    SCAN_REQUIRED: '等待扫码...',
    PENDING: '等待扫码...',
    WAITING: '等待扫码...',
    SCANNED: '已扫码，请在手机上确认...',
    PROCESSING: '正在刷新微信登录凭据...',
    CONFIRMED: '已确认，正在刷新登录凭据...',
    EXCHANGING: '正在刷新登录凭据...',
    REBINDING: '正在写入新的微信登录凭据...',
  }
  return statusMap[props.scanStatus.toUpperCase()] || '等待微信扫码确认...'
})

const defaultFailureText = computed(() =>
  props.phase === 'expired' ? '微信二维码已过期，请重新获取。' : '微信重认证失败，请重新获取。',
)
</script>

<style scoped>
.wx-reauth-content {
  padding: 8px 0 4px;
  text-align: center;
}

.scan-options-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.area-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.area-label {
  color: #595959;
  font-size: 13px;
  white-space: nowrap;
}

.area-select {
  width: 210px;
  text-align: left;
}

.proxy-hint {
  margin: -4px 0 10px;
  color: #1677ff;
  font-size: 12px;
}

.hint-text {
  margin-bottom: 16px;
  color: #595959;
  font-size: 13px;
  line-height: 1.6;
}

.qrcode-section {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  margin-bottom: 12px;
}

.qrcode-img {
  width: 200px;
  height: 200px;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}

.status-text {
  margin: 14px 0;
  color: #888;
  font-size: 13px;
}

.failure-text {
  margin-bottom: 18px;
  padding: 12px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
}

.failure-text.is-expired {
  color: #d48806;
  background: #fffbe6;
  border: 1px solid #ffe58f;
}

.failure-text.is-error {
  color: #cf1322;
  background: #fff1f0;
  border: 1px solid #ffa39e;
}

.failure-json-box {
  margin-bottom: 14px;
  text-align: left;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  background: #fafafa;
  overflow: hidden;
}

.failure-json-title {
  padding: 5px 10px;
  font-size: 12px;
  color: #595959;
  background: #f5f5f5;
  border-bottom: 1px solid #f0f0f0;
}

.failure-json {
  margin: 0;
  padding: 8px 10px;
  max-height: 180px;
  overflow: auto;
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.45;
  color: #262626;
  white-space: pre-wrap;
  word-break: break-all;
}

.action-row {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 16px;
}
</style>
