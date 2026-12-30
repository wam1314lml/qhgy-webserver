<template>
  <div class="flower-market-admin">
    <a-alert v-if="error" type="error" :message="error" show-icon />
    <a-card title="果市设置" :loading="loading">
      <template #extra>
        <a-button :disabled="saving" :loading="loading" @click="load">刷新</a-button>
      </template>
      <a-alert
        v-if="settings && !settings.transportReady"
        type="warning"
        message="交易执行服务尚未配置完整，服务器会拒绝开市。"
        show-icon
      />
      <a-form v-if="settings" layout="vertical" :model="form" @finish="save">
        <a-form-item label="开放果市页面入口">
          <a-switch
            v-model:checked="form.marketEntryVisible"
            :disabled="saving"
            aria-label="开放果市页面入口"
          />
        </a-form-item>
        <a-form-item label="开放果贸钱包入口与操作">
          <a-switch
            v-model:checked="form.walletEntryVisible"
            :disabled="saving"
            aria-label="开放果贸钱包入口与操作"
          />
        </a-form-item>
        <p class="hint">
          果市入口开关控制顶部导航栏显示与新进入页面的用户：关闭后，导航不展示入口且新进入或刷新显示已关闭；已经打开的页面仍可继续报价、购买与出售，已受理订单照常交割。果贸钱包入口及双向兑换开关独立生效。
        </p>
        <a-form-item label="允许新进入果市选购与出售">
          <a-switch v-model:checked="form.enabled" :disabled="saving || !settings.transportReady" />
        </a-form-item>
        <a-form-item label="允许配额兑换果贸币">
          <a-switch v-model:checked="form.exchangeEnabled" :disabled="saving" />
        </a-form-item>
        <a-form-item label="允许果贸币兑回配额">
          <a-switch v-model:checked="form.reverseExchangeEnabled" :disabled="saving" />
        </a-form-item>
        <div class="flower-admin-fields">
          <a-form-item label="每份配额点数" html-for="flower-admin-points">
            <a-input-number
              v-model:value="form.pointsPerLot"
              id="flower-admin-points"
              :min="1"
              :precision="0"
              :disabled="saving"
              style="width: 100%"
            />
          </a-form-item>
          <a-form-item label="每份果贸币" html-for="flower-admin-coins">
            <a-input-number
              v-model:value="form.coinsPerLot"
              id="flower-admin-coins"
              :min="1"
              :precision="0"
              :disabled="saving"
              style="width: 100%"
            />
          </a-form-item>
          <a-form-item label="卖方交易手续费（%）" html-for="flower-admin-fee">
            <a-input-number
              v-model:value="feePercent"
              id="flower-admin-fee"
              :min="0"
              :max="100"
              :precision="2"
              :disabled="saving"
              style="width: 100%"
            />
          </a-form-item>
        </div>
        <p>
          双向按完整份数兑换：{{ form.pointsPerLot }} 配额点 ↔ {{ form.coinsPerLot }}
          果贸币，不足一份不能兑换。果贸币为平台独立余额，不能抵扣卖家上架勾玉与买家游戏金币。
        </p>
        <p>
          手续费从已确认成交的卖家果贸币收入扣除。关闭果市入口不会打断已打开页面的买卖，也不会取消报价或订单；已受理订单按保存的费率结算。兑回开关单独控制。
        </p>
        <p class="hint">
          每组 25 个水果，每种水果最多 20 组，多种水果可合并结算；交易期间不中断日常挂机，买家支持最多同时与 10 位卖家并发加好友与交割。支付宝渠道独立撮合，微信/抖音/账密/手机验证码互通撮合。正常交割按双边成交凭据结算。顶号后先核对任一方完整匹配本单的游戏记录；核对 30 秒仍无法确认时，买家顶号向卖家支付本轮款项，卖家顶号退回本轮买家款项。卖家已成功上架后若买家游戏金币不足，同样按本轮单价向卖家赔付果贸币。责任付款沿原订单费率扣费，不计确认成交数量；双方均顶号时，以系统最先检测到并持久记录的顶号方为准。未购买部分仍退款。
        </p>
        <a-button type="primary" html-type="submit" :loading="saving">保存果市设置</a-button>
      </a-form>
      <p v-if="settings" class="hint">
        当前版本 {{ settings.version }} · {{ settings.enabled ? '已开市' : '未开市' }}
      </p>
    </a-card>
    <a-card title="市场统计" :loading="statsLoading">
      <template #extra>
        <a-button :loading="statsLoading" @click="loadStats">刷新</a-button>
      </template>
      <a-alert v-if="statsError" type="error" :message="statsError" show-icon />
      <div v-if="stats" class="flower-admin-stats">
        <div v-for="(value, key) in stats" :key="key">
          <span>{{ statName(String(key)) }}</span>
          <strong>{{ value }}</strong>
        </div>
      </div>
      <p v-else-if="!statsError">等待同步。</p>
    </a-card>
    <FlowerMarketModeration :token="token" @inspect="(id) => inspect({ id })" />
    <a-card title="交易订单" :loading="ordersLoading">
      <template #extra>
        <a-button :loading="ordersLoading" @click="loadOrders">刷新</a-button>
      </template>
      <a-alert v-if="orderError" type="error" :message="orderError" show-icon />
      <a-table
        :data-source="orders"
        :columns="columns"
        row-key="id"
        :pagination="{
          current: orderPage,
          pageSize: 20,
          total: orderTotal,
          showSizeChanger: false,
          onChange: pageOrders,
        }"
        :scroll="{ x: 680 }"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'progress'">
            {{ record.completedGroups }}/{{ record.groups }}组
          </template>
          <template v-if="column.key === 'status'">{{ statusName(record.status) }}</template>
          <template v-if="column.key === 'action'">
            <a-button size="small" @click="inspect(record)">查看进度</a-button>
          </template>
        </template>
      </a-table>
    </a-card>
    <a-modal
      :open="detailOpen"
      :footer="null"
      title="交易订单详情"
      @cancel="detailOpen = false"
    >
      <p v-if="detailError" class="hint">{{ detailError }}</p>
      <p v-if="detailBusy">正在读取订单进度。</p>
      <template v-if="detail">
        <p>
          订单 #{{ detail.id }} · {{ statusName(detail.status) }} · {{ phaseName(detail.phase) }}
        </p>
        <p>
          {{ fruitLabelByChannel(detail.flowerId) }} · {{ detail.completedGroups }}/{{
            detail.groups
          }}组
        </p>
        <p>上架方式：{{ marketListingMode(detail.listingMode) }}</p>
        <p>
          托管 {{ detail.totalCoins }} 果贸币，已付 {{ detail.paidCoins }}，退款
          {{ detail.refundCoins }}，手续费 {{ detail.feeCoins }}
        </p>
        <p v-if="detail.failureReason" class="hint" role="alert">
          失败原因：{{ detail.failureReason }}
        </p>
        <p class="hint">交割记录 · 北京时间（UTC+8）</p>
        <ol>
          <li v-for="evt in detail.events" :key="evt.id">
            {{ accountDate(evt.at) }} ·
            {{
              evt.message === '交易阶段：' + evt.phase
                ? '交易阶段：' + phaseName(evt.phase)
                : evt.message
            }}
          </li>
        </ol>
        <p class="hint">
          资金与游戏交割由服务器核对；此页面不提供强制成交、解除锁或跳过核对的操作。
        </p>
      </template>
    </a-modal>
  </div>
</template>
<script setup lang="ts">
import FlowerMarketModeration from './FlowerMarketModeration.vue'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../../utils/axios'
import { marketListingMode } from '../../utils/flowerMarket'
import { fruitLabelByChannel } from '../../utils/fruitCatalog'
import { accountDate } from '../../features/flower-market/useMarketSession'
import { FLOWER_MARKET_SETTINGS_UPDATED } from '../../utils/useFlowerMarketEntries'

const props = defineProps<{ token: string }>()
const options = () => ({
  headers: { Authorization: `Bearer ${props.token}` },
  handleErrorLocally: true,
})
const loading = ref(false)
const statsLoading = ref(false)
const ordersLoading = ref(false)
const saving = ref(false)
const error = ref('')
const statsError = ref('')
const orderError = ref('')
const settings = ref<any>(null)
const stats = ref<any>(null)
const orders = ref<any[]>([])
const detail = ref<any>(null)
const detailOpen = ref(false)
const form = ref({
  marketEntryVisible: false,
  walletEntryVisible: false,
  enabled: false,
  exchangeEnabled: false,
  reverseExchangeEnabled: false,
  pointsPerLot: 1,
  coinsPerLot: 100,
})
const feePercent = ref<number | null>(0)
let alive = true
let settingsVersion = 0
let statsVersion = 0
let ordersVersion = 0
const orderPage = ref(1)
const orderTotal = ref(0)
const detailBusy = ref(false)
const detailError = ref('')
let detailVersion = 0

function pageOrders(page: number) {
  orderPage.value = page
  void loadOrders()
}
const columns = [
  { title: '订单', dataIndex: 'id', key: 'id' },
  { title: '状态', key: 'status' },
  { title: '水果编号', dataIndex: 'flowerId', key: 'flowerId' },
  { title: '成交数量', key: 'progress' },
  { title: '托管果贸币', dataIndex: 'totalCoins', key: 'totalCoins' },
  { title: '操作', key: 'action' },
]
const data = (res: any) => {
  if (res.data?.success !== true || res.data.data == null) {
    throw new Error(res.data?.message || '返回格式异常')
  }
  return res.data.data
}
const err = (e: any) => e.response?.data?.message || e.message || '请求失败'
function apply(s: any) {
  settings.value = s
  form.value = {
    marketEntryVisible: s.marketEntryVisible === true,
    walletEntryVisible: s.walletEntryVisible === true,
    enabled: s.enabled,
    exchangeEnabled: s.exchangeEnabled,
    reverseExchangeEnabled: s.reverseExchangeEnabled,
    pointsPerLot: s.pointsPerLot,
    coinsPerLot: s.coinsPerLot,
  }
  feePercent.value = s.feeBasisPoints / 100
}
async function loadSettings() {
  if (saving.value) return
  const request = ++settingsVersion
  loading.value = true
  error.value = ''
  const captured = props.token
  try {
    const s = await axios.get('/api/admin/flower-market/settings', options())
    if (alive && request === settingsVersion && props.token === captured) {
      apply(data(s))
    }
  } catch (e) {
    if (alive && request === settingsVersion) error.value = err(e)
  } finally {
    if (alive && request === settingsVersion) loading.value = false
  }
}
async function loadStats() {
  const request = ++statsVersion
  statsLoading.value = true
  statsError.value = ''
  const captured = props.token
  try {
    const t = await axios.get('/api/admin/flower-market/stats', options())
    if (alive && request === statsVersion && props.token === captured) {
      stats.value = data(t)
    }
  } catch (e) {
    if (alive && request === statsVersion) statsError.value = err(e)
  } finally {
    if (alive && request === statsVersion) statsLoading.value = false
  }
}
async function loadOrders() {
  const request = ++ordersVersion
  ordersLoading.value = true
  orderError.value = ''
  const captured = props.token
  try {
    const o = await axios.get('/api/admin/flower-market/orders', {
      ...options(),
      params: { page: orderPage.value, limit: 20 },
    })
    if (alive && request === ordersVersion && props.token === captured) {
      const traded = data(o)
      if (!Array.isArray(traded.orders)) throw new Error('订单列表格式异常')
      orders.value = traded.orders
      orderTotal.value = Number(traded.pagination.total)
    }
  } catch (e) {
    if (alive && request === ordersVersion) orderError.value = err(e)
  } finally {
    if (alive && request === ordersVersion) ordersLoading.value = false
  }
}
async function load() {
  await Promise.all([loadSettings(), loadStats(), loadOrders()])
}
async function save() {
  if (saving.value || loading.value || !settings.value) return
  const f = form.value
  const basis = Math.round(Number(feePercent.value) * 100)
  if (
    !Number.isSafeInteger(f.pointsPerLot) ||
    f.pointsPerLot <= 0 ||
    !Number.isSafeInteger(f.coinsPerLot) ||
    f.coinsPerLot <= 0 ||
    feePercent.value === null ||
    !Number.isSafeInteger(basis) ||
    basis < 0 ||
    basis > 10000
  ) {
    error.value = '兑换比例须为正整数，手续费为 0–100%。'
    return
  }
  saving.value = true
  error.value = ''
  const captured = props.token
  try {
    const result = data(
      await axios.put(
        '/api/admin/flower-market/settings',
        { ...f, feeBasisPoints: basis, version: settings.value.version },
        options(),
      ),
    )
    if (alive && props.token === captured) {
      apply(result)
      window.dispatchEvent(new Event(FLOWER_MARKET_SETTINGS_UPDATED))
      message.success('果市设置已保存')
    }
  } catch (e) {
    if (alive) {
      error.value = err(e)
      apply(settings.value)
    }
  } finally {
    if (alive) saving.value = false
  }
}
async function inspect(row: any) {
  const request = ++detailVersion
  const captured = props.token
  detail.value = null
  detailOpen.value = true
  detailBusy.value = true
  detailError.value = ''
  try {
    const result = data(
      await axios.get('/api/admin/flower-market/orders/' + row.id, options()),
    )
    if (alive && captured === props.token && request === detailVersion) detail.value = result
  } catch (e) {
    if (alive && captured === props.token && request === detailVersion) detailError.value = err(e)
  } finally {
    if (alive && captured === props.token && request === detailVersion) detailBusy.value = false
  }
}

const statName = (key: string) =>
  (
    ({
      orderCount: '订单数量',
      completedOrders: '完成订单',
      activeOrders: '进行中订单',
      totalVolume: '累计交易果贸币',
      totalFees: '累计手续费',
      listingCount: '卖单数量',
      orders: '订单数量',
      completedGroups: '已成交组数',
      paidCoins: '已结算果贸币',
      feeCoins: '手续费果贸币',
      refundCoins: '退还果贸币',
      escrowCoins: '托管果贸币',
      openListings: '在售卖单',
      availableCoins: '可用果贸币',
      frozenCoins: '托管果贸币',
      totalAvailableCoins: '全站可用果贸币',
      totalFrozenCoins: '全站托管果贸币',
    }) as Record<string, string>
  )[key] || key

const statusName = (key: string) =>
  (
    ({
      completed: '已完成',
      partial: '部分成交',
      cancelled: '已取消',
      failed: '失败',
      pending: '等待执行',
      preparing: '双方准备',
      executing: '交割中',
      delivery_unknown: '交割结果待核对',
      cancelling: '正在安全取消',
      releasing: '安全释放中',
      running: '交割中',
      cancel_requested: '正在取消',
      reconciling: '核对中',
      manual_review: '待人工核对',
    }) as Record<string, string>
  )[key] || key

const phaseName = (key: string) =>
  (
    ({
      prepare: '交易准备',
      friends: '核对好友',
      apply: '申请好友',
      accept: '通过申请',
      friends_verify: '确认互为好友',
      put: '上架水果',
      buy: '买入水果',
      proof: '核对成交证据',
      cancel: '取消未成交部分',
      release: '安全释放',
      finished: '完成',
    }) as Record<string, string>
  )[key] || key

onMounted(load)
onBeforeUnmount(() => {
  alive = false
  settingsVersion++
  statsVersion++
  ordersVersion++
  detailVersion++
})
</script>
<style scoped>
.flower-market-admin {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  min-width: 0;
}
.flower-market-admin :deep(.ant-card),
.flower-market-admin :deep(.ant-card-body),
.flower-market-admin :deep(.ant-table-wrapper) {
  min-width: 0;
  max-width: 100%;
}
.flower-admin-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.flower-admin-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}
.flower-admin-stats > div {
  display: grid;
  gap: 8px;
  padding: 16px;
  background: #f5f8fa;
  border-radius: 10px;
}
.flower-admin-stats strong {
  font-size: 24px;
  overflow-wrap: anywhere;
}
.hint {
  color: #6b7c8d;
  font-size: 13px;
  line-height: 1.8;
}
.flower-market-admin p,
.flower-market-admin li {
  overflow-wrap: anywhere;
  line-height: 1.7;
}
@media (max-width: 600px) {
  .flower-admin-fields {
    grid-template-columns: 1fr;
  }
}
</style>
