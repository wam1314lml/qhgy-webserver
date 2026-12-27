<template>
  <a-card title="卡密购买设置" size="small" class="card-purchase-settings">
    <p class="settings-description">开启后，仅在所有在线支付方式都不可用时显示「卡密购买」。在线支付恢复后，自动显示原购买界面。</p>
    <a-alert v-if="error" type="error" show-icon :message="error" class="settings-error" />
    <a-spin :spinning="loading">
      <a-form :model="form" layout="vertical" @finish="save">
        <a-form-item label="启用卡密购买">
          <a-switch v-model:checked="form.enabled" aria-label="启用卡密购买" checked-children="开启" un-checked-children="关闭" :disabled="busy || !loaded" />
          <p class="settings-description">关闭后保留购买链接和图标。点击保存后生效。</p>
        </a-form-item>
        <a-form-item label="购买链接" :required="form.enabled">
          <a-input
            v-model:value="form.purchase_url"
            aria-label="卡密购买链接"
            placeholder="请输入本项目卡密商品的 HTTP 或 HTTPS 链接"
            :maxlength="2048"
            :disabled="busy || !loaded"
          />
        </a-form-item>
        <a-form-item label="购买图标">
          <div class="icon-editor">
            <img :src="form.icon_data_url || yunmaoIcon" alt="卡密购买图标预览" width="56" height="56" />
            <a-space wrap>
              <a-button :disabled="busy || !loaded" :loading="readingImage" @click="fileInput?.click()">
                <UploadOutlined /> 上传图标
              </a-button>
              <a-button :disabled="busy || !loaded || !form.icon_data_url" @click="form.icon_data_url = null">恢复默认图标</a-button>
            </a-space>
          </div>
          <input ref="fileInput" type="file" accept="image/png,image/jpeg" class="icon-file-input" aria-label="选择卡密购买图标" :disabled="busy || !loaded" @change="selectImage" />
          <p class="settings-description">支持 PNG、JPG，最大 2 MB，边长不超过 4096 像素，总像素不超过 1200 万。保存后生效。</p>
        </a-form-item>
        <a-space wrap>
          <a-button type="primary" html-type="submit" :loading="saving" :disabled="busy || !loaded">保存卡密购买设置</a-button>
          <a-button :disabled="busy" @click="load">重新读取</a-button>
        </a-space>
      </a-form>
    </a-spin>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { UploadOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import axios from '../../utils/axios'
import yunmaoIcon from '../../assets/yunmao-icon.jpg'
import { normalizePurchaseUrl, readCardPurchaseSettings, type CardPurchaseSettings } from '../../utils/cardPurchase'

const props = defineProps<{ token: string }>()
const form = reactive<CardPurchaseSettings>({ enabled: false, purchase_url: '', icon_data_url: null })
const loaded = ref(false), loading = ref(false), saving = ref(false), readingImage = ref(false), error = ref('')
const busy = computed(() => loading.value || saving.value || readingImage.value)
const fileInput = ref<HTMLInputElement | null>(null)
const endpoint = '/api/payment/admin/card-purchase-settings'
let generation = 0
let controller: AbortController | null = null
const options = () => ({ headers: { Authorization: `Bearer ${props.token}` }, handleErrorLocally: true, signal: controller?.signal })
const errorText = (e: any) => e.response?.data?.message || e.message || '操作失败，请稍后重试'

async function load() {
  if (busy.value || !props.token) return
  const scope = generation
  controller = new AbortController()
  loading.value = true
  loaded.value = false
  error.value = ''
  try {
    const { data } = await axios.get(endpoint, options())
    if (scope !== generation) return
    if (!data.success) throw new Error(data.message || '读取卡密购买设置失败')
    Object.assign(form, readCardPurchaseSettings(data.data))
    loaded.value = true
  } catch (e) { if (scope === generation) error.value = errorText(e) }
  finally { if (scope === generation) loading.value = false }
}

async function save() {
  if (busy.value || !loaded.value || !props.token) return
  let purchaseUrl: string
  try { purchaseUrl = normalizePurchaseUrl(form.purchase_url, form.enabled) }
  catch { error.value = '请输入有效的 HTTP 或 HTTPS 购买链接（不能包含账号密码）'; return }
  const scope = generation
  controller = new AbortController()
  saving.value = true
  error.value = ''
  try {
    const { data } = await axios.put(endpoint, { enabled: form.enabled, purchase_url: purchaseUrl, icon_data_url: form.icon_data_url }, options())
    if (scope !== generation) return
    if (!data.success) throw new Error(data.message || '保存卡密购买设置失败')
    Object.assign(form, readCardPurchaseSettings(data.data))
    message.success('卡密购买设置已保存')
  } catch (e) { if (scope === generation) error.value = errorText(e) }
  finally { if (scope === generation) saving.value = false }
}

async function selectImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value || !loaded.value) return
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size === 0 || file.size > 2 * 1024 * 1024) {
    error.value = '请选择不超过 2 MB 的 PNG 或 JPG 图片'
    return
  }
  const scope = generation
  readingImage.value = true
  error.value = ''
  try {
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('图片读取失败'))
      reader.onerror = () => reject(new Error('图片读取失败，请重新选择'))
      reader.readAsDataURL(file)
    })
    if (scope === generation) form.icon_data_url = image
  } catch (e) { if (scope === generation) error.value = errorText(e) }
  finally { if (scope === generation) readingImage.value = false }
}

watch(() => props.token, () => {
  generation++
  controller?.abort()
  loaded.value = loading.value = saving.value = readingImage.value = false
  error.value = ''
  Object.assign(form, { enabled: false, purchase_url: '', icon_data_url: null })
  void load()
}, { immediate: true })
onUnmounted(() => { generation++; controller?.abort() })
</script>

<style scoped>
.settings-description { margin: 8px 0 16px; color: #667085; line-height: 1.6; }
.settings-error { margin-bottom: 16px; }
.icon-editor { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.icon-editor img { flex-shrink: 0; object-fit: contain; border: 1px solid #e5e7eb; border-radius: 6px; padding: 4px; background: #fff; }
.card-purchase-settings .icon-file-input { display: none; }
</style>
