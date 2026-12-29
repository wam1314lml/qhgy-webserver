<template>
  <div class="card-key-management p-6 bg-gray-50 min-h-full">
    <!-- 统计概览 -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <a-card size="small" class="text-center">
        <div class="text-2xl font-bold text-blue-600">{{ stats.total }}</div>
        <div class="text-gray-500 text-sm mt-1">总卡密数</div>
      </a-card>
      <a-card size="small" class="text-center">
        <div class="text-2xl font-bold text-green-600">{{ stats.unused_count }}</div>
        <div class="text-gray-500 text-sm mt-1">未使用</div>
      </a-card>
      <a-card size="small" class="text-center">
        <div class="text-2xl font-bold text-orange-500">{{ stats.used_count }}</div>
        <div class="text-gray-500 text-sm mt-1">已兑换</div>
      </a-card>
      <a-card size="small" class="text-center">
        <div class="text-2xl font-bold text-purple-600">¥{{ formatNum(stats.used_face_value) }}</div>
        <div class="text-gray-500 text-sm mt-1">已兑换面值</div>
      </a-card>
    </div>

    <!-- 操作栏 -->
    <a-card class="mb-4">
      <div class="flex flex-wrap items-center gap-3">
        <a-button type="primary" @click="generateOpen = true">
          <PlusOutlined /> 生成卡密
        </a-button>
        <a-input-search
          v-model:value="searchCode"
          placeholder="输入完整卡密精确查询"
          aria-label="查询卡密"
          enter-button="查询"
          allow-clear
          style="width:320px; max-width:100%"
          @search="handleSearch"
        />
        <a-select v-model:value="filterStatus" placeholder="状态筛选" style="width:120px" allowClear @change="loadList(1)">
          <a-select-option value="unused">未使用</a-select-option>
          <a-select-option value="used">已使用</a-select-option>
          <a-select-option value="destroyed">已销毁</a-select-option>
        </a-select>
        <a-select v-model:value="filterType" placeholder="类型筛选" style="width:120px" allowClear @change="loadList(1)">
          <a-select-option value="admin">管理员卡</a-select-option>
          <a-select-option value="welfare">福利卡</a-select-option>
          <a-select-option value="event">活动卡密</a-select-option>
        </a-select>
        <a-button @click="resetFilters">重置</a-button>
        <a-button @click="refreshAll">
          <ReloadOutlined /> 刷新
        </a-button>
      </div>
    </a-card>

    <!-- 卡密列表 -->
    <a-card>
      <a-alert
        v-if="locatedRedeemedCard"
        type="info"
        show-icon
        style="margin-bottom: 12px"
      >
        <template #message>
          <div class="located-stack">
            <div class="located-banner">
              <span>
                已定位卡密 <code>{{ locatedRedeemedCard.code }}</code> 的兑换人：
                <strong>{{ locatedRedeemedCard.used_by_username || `用户 #${locatedRedeemedCard.used_by_user_id}` }}</strong>
                <a-tag
                  v-if="locatedRedeemedCard.used_by_status && locatedRedeemedCard.used_by_status !== 'active'"
                  color="red"
                  style="margin-left: 6px"
                >
                  已封禁
                </a-tag>
              </span>
              <a-button type="primary" size="small" @click="openRedeemerDrawer(locatedRedeemedCard)">
                管理主卡兑换人（绿卡/封禁）
              </a-button>
            </div>
            <div
              v-for="wc in locatedRedeemedCard.issued_welfare_cards || []"
              :key="wc.id"
              class="located-banner located-sub-row"
            >
              <span>
                <a-tag color="purple">关联闺蜜副卡</a-tag>
                <code>{{ wc.code }}</code>
                <a-tag :color="statusColor(wc.status)" style="margin-left: 4px">{{ statusText(wc.status) }}</a-tag>
                <template v-if="wc.used_by_user_id">
                  副卡兑换人：<strong>{{ wc.used_by_username || `用户 #${wc.used_by_user_id}` }}</strong>
                  <a-tag
                    v-if="wc.used_by_status && wc.used_by_status !== 'active'"
                    color="red"
                    style="margin-left: 4px"
                  >
                    已封禁
                  </a-tag>
                </template>
                <span v-else-if="wc.status === 'unused'" class="text-gray-500 text-xs">尚未兑换</span>
              </span>
              <a-button
                v-if="wc.used_by_user_id"
                size="small"
                type="primary"
                ghost
                @click="openRedeemerDrawer(wc)"
              >
                操作副卡兑换人（绿卡/封禁）
              </a-button>
              <a-popconfirm
                v-else-if="wc.status === 'unused'"
                title="确定立即销毁该未兑换的闺蜜副卡？"
                ok-text="确定销毁"
                cancel-text="取消"
                ok-type="danger"
                :disabled="!!destroyingIds[wc.id]"
                @confirm="destroyCard(wc.id)"
              >
                <a-button size="small" danger :loading="!!destroyingIds[wc.id]" :disabled="!!destroyingIds[wc.id]">
                  销毁副卡
                </a-button>
              </a-popconfirm>
            </div>
          </div>
        </template>
      </a-alert>

      <a-table
        :dataSource="list"
        :columns="columns"
        :loading="loading"
        :locale="{ emptyText: '未找到符合条件的卡密' }"
        :pagination="{
          current: currentPage,
          pageSize: pageSize,
          total: total,
          showSizeChanger: false,
          onChange: loadList
        }"
        rowKey="id"
        size="small"
        :scroll="{ x: 1020 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'code'">
            <span class="font-mono font-bold">{{ record.code }}</span>
          </template>
          <template v-if="column.key === 'type'">
            <a-tag :color="record.type === 'admin' ? 'blue' : record.type === 'event' ? 'orange' : 'green'">
              {{ record.type === 'admin' ? '管理员卡' : record.type === 'event' ? '活动卡密' : '福利卡' }}
            </a-tag>
          </template>
          <template v-if="column.key === 'status'">
            <a-tag :color="statusColor(record.status)">{{ statusText(record.status) }}</a-tag>
          </template>
          <template v-if="column.key === 'face_value'">
            <span v-if="record.type === 'admin' || record.type === 'event'">¥{{ formatNum(record.face_value) }}</span>
            <span v-else class="text-gray-400">-</span>
          </template>
          <template v-if="column.key === 'use_policy'">
            <span>{{ policyText(record.use_policy) }}</span>
            <span v-if="record.use_policy === 4 && record.transfer_fee > 0" class="text-orange-500 text-xs ml-1">(-{{ record.transfer_fee }}配额)</span>
          </template>
          <template v-if="column.key === 'gift_card'">
            <div v-if="(record.type === 'admin' && Number(record.gift_card_enabled) === 1 && Number(record.gift_card_points) > 0) || (record.issued_welfare_cards && record.issued_welfare_cards.length)" class="gift-card-cell">
              <div v-if="record.type === 'admin' && Number(record.gift_card_enabled) === 1 && Number(record.gift_card_points) > 0">
                <a-tag color="purple">赠 {{ record.gift_card_points }} 配额</a-tag>
                <span class="text-xs text-gray-500">{{ policyText(record.gift_card_use_policy) }}</span>
                <span v-if="Number(record.gift_card_use_policy) === 4 && Number(record.gift_card_transfer_fee) > 0" class="text-orange-500 text-xs ml-1">(-{{ record.gift_card_transfer_fee }}配额)</span>
              </div>
              <div
                v-for="wc in record.issued_welfare_cards || []"
                :key="wc.id"
                class="issued-welfare-line"
              >
                <code class="issued-welfare-code">{{ wc.code }}</code>
                <a-tag :color="statusColor(wc.status)" class="issued-welfare-tag">{{ statusText(wc.status) }}</a-tag>
                <template v-if="wc.used_by_user_id">
                  <a-button
                    type="link"
                    size="small"
                    style="padding: 0; height: auto; font-size: 12px"
                    @click="openRedeemerDrawer(wc)"
                  >
                    {{ wc.used_by_username || `用户 #${wc.used_by_user_id}` }}
                  </a-button>
                  <a-tag v-if="wc.used_by_status && wc.used_by_status !== 'active'" color="red" class="issued-welfare-tag">已封禁</a-tag>
                </template>
                <a-popconfirm
                  v-else-if="wc.status === 'unused'"
                  title="确定销毁该未兑换的闺蜜副卡？"
                  ok-text="确定销毁"
                  cancel-text="取消"
                  ok-type="danger"
                  :disabled="!!destroyingIds[wc.id]"
                  @confirm="destroyCard(wc.id)"
                >
                  <a-button type="link" danger size="small" style="padding: 0; height: auto; font-size: 12px" :loading="!!destroyingIds[wc.id]">
                    销毁副卡
                  </a-button>
                </a-popconfirm>
              </div>
            </div>
            <span v-else class="text-gray-400 text-xs">-</span>
          </template>
          <template v-if="column.key === 'used_by_username'">
            <template v-if="record.used_by_user_id">
              <a-button
                type="link"
                size="small"
                style="padding: 0; height: auto"
                @click="openRedeemerDrawer(record)"
              >
                {{ record.used_by_username || `用户 #${record.used_by_user_id}` }}
              </a-button>
              <a-tag
                v-if="record.used_by_status && record.used_by_status !== 'active'"
                color="red"
                style="margin-left: 4px"
              >
                已封禁
              </a-tag>
            </template>
            <span v-else class="text-gray-400 text-xs">-</span>
          </template>
          <template v-if="column.key === 'action'">
            <a-space size="small">
              <a-button
                v-if="record.used_by_user_id"
                size="small"
                type="primary"
                ghost
                @click="openRedeemerDrawer(record)"
              >
                定位兑换人
              </a-button>
              <a-popconfirm
                v-if="record.status === 'unused'"
                title="确定销毁该卡密？销毁后将从充值统计中移除且不可恢复。"
                ok-text="确定销毁"
                cancel-text="取消"
                ok-type="danger"
                :disabled="!!destroyingIds[record.id]"
                @confirm="destroyCard(record.id)"
              >
                <a-button size="small" danger :loading="!!destroyingIds[record.id]" :disabled="!!destroyingIds[record.id]">销毁</a-button>
              </a-popconfirm>
              <span v-if="!record.used_by_user_id && record.status !== 'unused'" class="text-gray-400 text-xs">-</span>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-card>

    <CardRedeemerDrawer
      :open="redeemerDrawerOpen"
      :card-id="redeemerCardId"
      :token="props.token"
      @close="redeemerDrawerOpen = false"
      @status-changed="handleRedeemerStatusChanged"
      @card-destroyed="handleLinkedCardDestroyed"
    />

    <!-- 生成卡密弹窗 -->
    <a-modal
      v-model:open="generateOpen"
      title="生成充值卡密"
      :footer="null"
      :closable="!generating"
      :mask-closable="!generating"
      :keyboard="!generating"
      :after-close="resetGeneration"
      destroy-on-close
    >
      <template v-if="generatedCodes.length">
        <p>已生成 {{ generatedCodes.length }} 张卡密，请复制或下载保存。</p>
        <a-textarea ref="generationFeedback" :value="generatedCodes.join('\n')" readonly :rows="8" aria-label="本批生成的卡密" />
        <a-space wrap class="mt-4">
          <a-button type="primary" @click="copyCodes">复制卡密</a-button>
          <a-button @click="downloadCodes">下载卡密</a-button>
          <a-button @click="generatedCodes = []">再生成一批</a-button>
        </a-space>
      </template>
      <a-form v-else layout="vertical" :model="generateForm" :disabled="generating" @finish="generateCards">
        <a-alert class="mb-4" type="info" show-icon message="每张卡密只能兑换一次。生成后请及时复制或下载保存；管理员卡开启「赠福利卡」后兑换将自动发放附属福利卡，福利卡一概不计入充值与分成。" />
        <a-form-item label="卡密类型" required>
          <a-radio-group v-model:value="generateForm.card_type">
            <a-radio value="admin">管理员卡</a-radio>
            <a-radio value="event">活动卡密</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item name="label" label="卡密名称"
          :rules="[{ required: true, whitespace: true, max: 100, message: '请输入卡密名称，最多 100 个字' }]">
          <a-input v-model:value="generateForm.label" :maxlength="100" placeholder="例如月卡" autofocus />
        </a-form-item>
        <a-form-item name="points" label="每张到账配额"
          :rules="[{ required: true, type: 'integer', min: 1, max: 1000000, message: '请输入 1 至 1000000 的整数' }]">
          <a-input-number v-model:value="generateForm.points" style="width: 100%" />
        </a-form-item>
        <a-form-item name="face_value" label="每张卡面值（元）"
          :rules="[
            { required: true, type: 'number', min: 0, max: 99999999.99, message: '请输入 0 至 99999999.99 的金额' },
            { pattern: /^\d+(\.\d{1,2})?$/, message: '卡面值最多保留两位小数' }
          ]">
          <a-input-number v-model:value="generateForm.face_value" :step="0.01" style="width: 100%" />
        </a-form-item>
        <a-form-item name="count" label="生成数量（1 至 500 张）"
          :rules="[{ required: true, type: 'integer', min: 1, max: 500, message: '每批可生成 1 至 500 张，请输入整数' }]">
          <a-input-number v-model:value="generateForm.count" addon-after="张" style="width: 100%" />
        </a-form-item>

        <template v-if="generateForm.card_type === 'admin'">
          <a-divider style="margin: 12px 0">附属福利卡（闺蜜卡）设置</a-divider>

          <a-form-item label="赠福利卡" tooltip="主卡兑换成功后自动生成一张附属福利卡发放给兑换人，福利卡不计入充值记录">
            <a-switch
              v-model:checked="generateForm.gift_card_enabled"
              :checkedValue="1"
              :unCheckedValue="0"
            />
          </a-form-item>

          <template v-if="generateForm.gift_card_enabled === 1">
            <a-form-item name="gift_card_points" label="赠点数卡"
              tooltip="附属福利卡包含的配额（不计入充值统计）"
              :rules="[{ required: true, type: 'integer', min: 1, max: 1000000, message: '赠福利卡配额必须是 1 至 1000000 的整数' }]">
              <a-input-number
                v-model:value="generateForm.gift_card_points"
                :min="1"
                :max="1000000"
                :precision="0"
                placeholder="例如：30"
                style="width: 100%"
              />
            </a-form-item>

            <a-form-item name="gift_card_use_policy" label="兑卡策略" tooltip="控制主卡兑换人收到附属福利卡后谁可以兑换">
              <a-select v-model:value="generateForm.gift_card_use_policy" style="width: 100%">
                <a-select-option :value="1">无绑定（任何人均可使用）</a-select-option>
                <a-select-option :value="2">仅限本人使用（收卡人）</a-select-option>
                <a-select-option :value="3">除本人外的人使用</a-select-option>
                <a-select-option :value="4">本人使用扣手续费，他人免费</a-select-option>
              </a-select>
            </a-form-item>

            <template v-if="generateForm.gift_card_use_policy === 4">
              <a-form-item name="gift_card_transfer_fee" label="手续费（配额）"
                :rules="[{ required: true, type: 'integer', min: 0, max: generateForm.gift_card_points ?? 1000000, message: '手续费须为 0 至赠福利卡配额的整数' }]">
                <a-input-number
                  v-model:value="generateForm.gift_card_transfer_fee"
                  :min="0"
                  :max="generateForm.gift_card_points ?? 1000000"
                  :precision="0"
                  placeholder="本人兑换时扣除的手续费配额"
                  style="width: 100%"
                />
                <div class="text-xs text-gray-400 mt-1">本人兑换实际获得配额 = 赠点数卡配额 - 手续费；他人兑换不扣手续费</div>
              </a-form-item>

              <a-form-item name="gift_card_transfer_fee_reason" label="手续费原因（展示给兑换方）">
                <a-input
                  v-model:value="generateForm.gift_card_transfer_fee_reason"
                  :maxlength="200"
                  placeholder="例：分销佣金、代购服务费等"
                />
              </a-form-item>
            </template>
          </template>
        </template>

        <div v-if="generateError" ref="generationFeedback" tabindex="-1" class="mb-4">
          <a-alert type="error" show-icon :message="generateError" />
        </div>
        <a-space>
          <a-button type="primary" html-type="submit" :loading="generating">确认生成</a-button>
          <a-button @click="generateOpen = false">取消</a-button>
        </a-space>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onBeforeUnmount } from 'vue'
import { message } from 'ant-design-vue'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { isAxiosError } from 'axios'
import axios from '../../utils/axios'
import CardRedeemerDrawer from './CardRedeemerDrawer.vue'

const props = defineProps<{ token: string }>()

// ─── 状态 ───
const loading = ref(false)
const destroyingIds = reactive<Record<number, boolean>>({})
const list = ref<any[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(20)
const searchCode = ref('')
const appliedCode = ref('')
let listRequestId = 0
const filterStatus = ref<string | undefined>(undefined)
const filterType = ref<string | undefined>(undefined)
const redeemerDrawerOpen = ref(false)
const redeemerCardId = ref<number | null>(null)
const locatedRedeemedCard = computed(() => {
  if (!appliedCode.value || list.value.length !== 1) return null
  const item = list.value[0]
  return item?.used_by_user_id ? item : null
})

const generateOpen = ref(false)
const generating = ref(false)
const generateError = ref('')
const generatedCodes = ref<string[]>([])
const generationFeedback = ref<{ focus: () => void }>()
const defaultForm = {
  label: '',
  points: 100,
  face_value: 0,
  count: 1,
  card_type: 'admin',
  gift_card_enabled: 0,
  gift_card_points: 30,
  gift_card_use_policy: 1,
  gift_card_transfer_fee: 0,
  gift_card_transfer_fee_reason: '',
}
const generateForm = reactive({ ...defaultForm })
watch(() => generateForm.card_type, cardType => {
  if (cardType !== 'admin') generateForm.gift_card_enabled = 0
})
let sessionId = 0
let statsRequestId = 0
const emptyStats = {
  total: 0, unused_count: 0, used_count: 0, destroyed_count: 0,
  total_face_value: 0, used_face_value: 0
}
const stats = reactive({ ...emptyStats })

// ─── 表格列 ───
const columns = [
  { title: '卡密', key: 'code', dataIndex: 'code', width: 200 },
  { title: '类型', key: 'type', dataIndex: 'type', width: 100 },
  { title: '卡密名称', key: 'label', dataIndex: 'label', width: 120 },
  { title: '配额', key: 'points', dataIndex: 'points', width: 80 },
  { title: '卡面值', key: 'face_value', dataIndex: 'face_value', width: 100 },
  { title: '使用策略', key: 'use_policy', dataIndex: 'use_policy', width: 160 },
  { title: '赠福利卡 / 关联副卡', key: 'gift_card', width: 250 },
  { title: '状态', key: 'status', dataIndex: 'status', width: 90 },
  { title: '兑换用户', key: 'used_by_username', dataIndex: 'used_by_username', width: 150 },
  { title: '兑换时间', key: 'used_at', dataIndex: 'used_at', width: 160 },
  { title: '生成人', key: 'created_by_username', dataIndex: 'created_by_username', width: 100 },
  { title: '操作', key: 'action', width: 118, fixed: 'right' },
]

// ─── 工具 ───
function formatNum(v: number) { return Number(v || 0).toFixed(2) }
function statusText(s: string) { return { unused: '未使用', used: '已使用', destroyed: '已销毁' }[s] || s }
function statusColor(s: string) { return { unused: 'green', used: 'blue', destroyed: 'red' }[s] || 'default' }
function policyText(p: number) {
  return { 1: '无绑定', 2: '仅限本人', 3: '仅限他人', 4: '本人扣费/他人免费' }[p] || '无绑定'
}

const authOptions = () => ({ headers: { Authorization: `Bearer ${props.token}` }, handleErrorLocally: true })

function readError(err: unknown, fallback: string) {
  if (isAxiosError(err)) return err.response?.data?.message || fallback
  return err instanceof Error ? err.message : fallback
}

function resetGeneration() {
  generatedCodes.value = []
  generateError.value = ''
  Object.assign(generateForm, defaultForm)
}

// 提交期间表单会禁用，完成后将键盘焦点移回弹窗。
watch(generationFeedback, target => target?.focus(), { flush: 'post' })

async function generateCards() {
  if (!generateOpen.value || generating.value || generatedCodes.value.length || !props.token) return
  const session = sessionId
  const { label, points, face_value, count, card_type } = generateForm
  const giftEnabled = card_type === 'admin' && Number(generateForm.gift_card_enabled) === 1 ? 1 : 0
  const giftPoints = giftEnabled ? Number(generateForm.gift_card_points) : 0
  const giftPolicy = giftEnabled ? Number(generateForm.gift_card_use_policy) : 1
  const giftFee = giftEnabled && giftPolicy === 4 ? Number(generateForm.gift_card_transfer_fee) : 0
  const giftFeeReason = giftEnabled && giftPolicy === 4 ? String(generateForm.gift_card_transfer_fee_reason || '').trim() : ''
  if (giftEnabled) {
    if (!Number.isInteger(giftPoints) || giftPoints < 1 || giftPoints > 1000000) {
      generateError.value = '赠福利卡配额必须是 1 至 1000000 的整数'
      return
    }
    if (![1, 2, 3, 4].includes(giftPolicy)) {
      generateError.value = '请选择有效的福利卡兑卡策略'
      return
    }
    if (giftPolicy === 4 && (!Number.isInteger(giftFee) || giftFee < 0 || giftFee > giftPoints)) {
      generateError.value = '手续费须为 0 至赠福利卡配额的整数'
      return
    }
  }
  const uncertain = '生成结果未确认，请先刷新卡密列表核对，避免重复生成。'
  generating.value = true
  generateError.value = ''
  try {
    const { data } = await axios.post('/api/card-key/admin/generate', {
      label: label.trim(),
      points,
      face_value,
      count,
      use_policy: 1,
      card_type,
      gift_card_enabled: giftEnabled,
      gift_card_points: giftPoints,
      gift_card_use_policy: giftPolicy,
      gift_card_transfer_fee: giftFee,
      gift_card_transfer_fee_reason: giftFeeReason,
    }, authOptions())
    if (session !== sessionId) return
    const codes = data?.data?.codes
    if (!data?.success || !Array.isArray(codes) || codes.length !== count
      || codes.some(code => typeof code !== 'string' || !code.trim()) || new Set(codes).size !== count) {
      generateError.value = data?.success === false && data.message ? data.message : uncertain
      return
    }
    generatedCodes.value = codes
    void loadStats()
    void resetFilters()
  } catch (err) {
    if (session !== sessionId) return
    const response = isAxiosError(err) ? err.response : undefined
    generateError.value = response && response.status < 500 ? response.data?.message || uncertain : uncertain
  } finally {
    if (session === sessionId) generating.value = false
  }
}

async function copyCodes() {
  try {
    await navigator.clipboard.writeText(generatedCodes.value.join('\n'))
    message.success('卡密已复制')
  } catch {
    message.error('复制失败，请手动复制或下载卡密')
  }
}

function downloadCodes() {
  const blob = new Blob([generatedCodes.value.join('\r\n')], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = '充值卡密.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// ─── 数据加载 ───
async function loadStats() {
  const requestId = ++statsRequestId
  try {
    const { data } = await axios.get('/api/card-key/admin/statistics', authOptions())
    if (requestId !== statsRequestId) return
    if (!data.success) throw new Error(data.message || '读取卡密统计失败')
    Object.assign(stats, data.data)
  } catch (err) {
    if (requestId === statsRequestId) message.error(readError(err, '读取卡密统计失败，请刷新重试'))
  }
}

function refreshAll() {
  void loadStats()
  void loadList(currentPage.value)
}

function openRedeemerDrawer(record: any) {
  if (!record?.id) return
  redeemerCardId.value = Number(record.id)
  redeemerDrawerOpen.value = true
}

function handleRedeemerStatusChanged(payload: { userId: number; status: string; isBanned: boolean }) {
  for (const row of list.value) {
    if (Number(row.used_by_user_id) === payload.userId) {
      row.used_by_status = payload.status
    }
    if (Array.isArray(row.issued_welfare_cards)) {
      for (const wc of row.issued_welfare_cards) {
        if (Number(wc.used_by_user_id) === payload.userId) {
          wc.used_by_status = payload.status
        }
      }
    }
  }
}

function handleLinkedCardDestroyed(payload: { cardId: number }) {
  for (const row of list.value) {
    if (Number(row.id) === payload.cardId) {
      row.status = 'destroyed'
    }
    if (Array.isArray(row.issued_welfare_cards)) {
      for (const wc of row.issued_welfare_cards) {
        if (Number(wc.id) === payload.cardId) {
          wc.status = 'destroyed'
        }
      }
    }
  }
  void loadStats()
}

async function handleSearch(value: string) {
  searchCode.value = value.trim().toUpperCase()
  appliedCode.value = searchCode.value
  await loadList(1)
  if (appliedCode.value && list.value.length === 1 && list.value[0]?.used_by_user_id) {
    openRedeemerDrawer(list.value[0])
  }
}

function resetFilters() {
  searchCode.value = ''
  appliedCode.value = ''
  filterStatus.value = undefined
  filterType.value = undefined
  return loadList(1)
}

async function loadList(page = 1) {
  const requestId = ++listRequestId
  loading.value = true
  currentPage.value = page
  try {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize.value),
      ...(filterStatus.value ? { status: filterStatus.value } : {}),
      ...(filterType.value ? { type: filterType.value } : {}),
      ...(appliedCode.value ? { code: appliedCode.value } : {}),
    })
    const { data } = await axios.get(`/api/card-key/admin/list?${params}`, authOptions())
    if (requestId !== listRequestId) return
    if (!data.success) throw new Error(data.message || '查询卡密失败')
    list.value = data.data.list
    total.value = data.data.total
  } catch (err) {
    if (requestId !== listRequestId) return
    list.value = []
    total.value = 0
    message.error(readError(err, '查询卡密失败，请稍后重试'))
  } finally {
    if (requestId === listRequestId) loading.value = false
  }
}

async function destroyCard(id: number) {
  if (destroyingIds[id]) return
  const session = sessionId
  destroyingIds[id] = true
  try {
    const { data } = await axios.post('/api/card-key/admin/destroy/' + id, {}, authOptions())
    if (session !== sessionId) return
    if (!data.success) throw new Error(data.message || '销毁卡密失败')
    message.success(data.message || '卡密已销毁')
    refreshAll()
  } catch (err) {
    if (session === sessionId) message.error(readError(err, '销毁卡密失败，请刷新后核对'))
  } finally {
    if (session === sessionId) delete destroyingIds[id]
  }
}

function invalidateRequests() {
  sessionId++
  listRequestId++
  statsRequestId++
}

watch(() => props.token, token => {
  invalidateRequests()
  Object.keys(destroyingIds).forEach(k => delete destroyingIds[Number(k)])
  generateOpen.value = generating.value = loading.value = false
  resetGeneration()
  list.value = []
  total.value = 0
  redeemerDrawerOpen.value = false
  redeemerCardId.value = null
  Object.assign(stats, emptyStats)
  if (token) {
    void loadStats()
    void resetFilters()
  }
}, { immediate: true })
onBeforeUnmount(invalidateRequests)
</script>

<style scoped>
.located-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.located-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.located-sub-row {
  padding-top: 6px;
  border-top: 1px dashed rgba(22, 119, 255, 0.25);
}

.gift-card-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.issued-welfare-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12px;
}

.issued-welfare-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 600;
  color: #6b21a8;
  user-select: all;
}

.issued-welfare-tag {
  margin-inline-end: 0;
  font-size: 11px;
  line-height: 16px;
}
</style>
