<template>
  <a-card title="果市违规与封禁" class="market-moderation">
    <template #extra>
      <a-button aria-label="刷新" :loading="loading" :disabled="saving" @click="load">刷新</a-button>
    </template>
    <p class="hint">
      仅登记交易中的明确顶号信号。封禁按网站用户生效，覆盖其全部果园；下架所有商品并禁止购买。解除封禁后需重新发布商品。
    </p>
    <FlowerMarketAutoBanRule :token="token" />
    <div class="filters">
      <a-radio-group v-model:value="mode" :disabled="saving" @change="changeMode">
        <a-radio-button value="violations">顶号记录</a-radio-button>
        <a-radio-button value="bans">封禁名单</a-radio-button>
      </a-radio-group>
      <a-input-number
        v-model:value="userId"
        :min="1"
        :precision="0"
        placeholder="网站用户 ID"
        aria-label="筛选网站用户 ID"
        :disabled="saving"
      />
      <a-button :disabled="saving" aria-label="查询" @click="search">查询</a-button>
      <a-button :disabled="saving" aria-label="重置" @click="reset">重置</a-button>
    </div>
    <a-alert v-if="error" type="error" :message="error" show-icon />
    <a-table
      :columns="columns"
      :data-source="items"
      :loading="loading"
      :row-key="rowKey"
      :scroll="{ x: 820 }"
      :pagination="{
        current: page,
        pageSize: 20,
        total,
        showSizeChanger: false,
        onChange: pageChanged,
      }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'user'">
          {{ record.username }}<br /><small>用户 #{{ record.userId }}</small>
        </template>
        <template v-else-if="column.key === 'account'">
          {{ record.nickname || '角色已删除' }}<br /><small>角色 #{{ record.accountId }}</small>
        </template>
        <template v-else-if="column.key === 'role'">
          {{ record.role === 'buyer' ? '买家' : '卖家' }} · {{ phaseName(record.phase) }}
        </template>
        <template v-else-if="column.key === 'time'">
          {{ accountDate(mode === 'bans' ? record.updatedAt : Number(record.detectedAt)) }}
        </template>
        <template v-else-if="column.key === 'order'">
          <a-button type="link" size="small" @click="emit('inspect', record.orderId)">查看订单</a-button
          ><br /><small>{{ record.orderId.slice(0, 8) }}</small>
        </template>
        <template v-else-if="column.key === 'status'">
          <a-tag :color="record.banned ? 'red' : 'default'">{{
            record.banned ? '果市已封禁' : '未封禁'
          }}</a-tag>
        </template>
        <template v-else-if="column.key === 'banType'">
          {{
            record.source === 'auto'
              ? '规则自动封禁'
              : '人工封禁 · 管理员 #' + record.actorId
          }}<br /><small>{{
            record.expiresAt ? '到期：' + accountDate(Number(record.expiresAt)) : '长期（需人工解封）'
          }}</small>
        </template>
        <template v-else-if="column.key === 'action'">
          <a-button
            :danger="mode !== 'bans' && !record.banned"
            size="small"
            :disabled="saving"
            @click="openAction(record)"
          >
            {{ mode === 'bans' || record.banned ? '解除封禁' : '封禁果市' }}
          </a-button>
        </template>
      </template>
    </a-table>
    <a-modal
      v-model:open="actionOpen"
      :title="target?.active ? '封禁该用户的果市功能' : '解除果市封禁'"
      :confirm-loading="saving"
      :closable="!saving"
      :mask-closable="!saving"
      :keyboard="!saving"
      :cancel-button-props="{ disabled: saving }"
      @ok="save"
      @cancel="closeAction"
    >
      <template v-if="target">
        <p>{{ target.username }} · 用户 #{{ target.userId }}</p>
        <p>
          {{
            target.active
              ? '该用户名下全部果园将停止买卖，商品下架；已有未成交订单进入退款收尾。网站其他功能不受影响。'
              : '恢复新买卖权限，原下架商品不会自动恢复。'
          }}
        </p>
        <a-form layout="vertical">
          <a-form-item label="操作原因">
            <a-textarea
              v-model:value="reason"
              :maxlength="250"
              show-count
              :rows="3"
              :disabled="saving"
            />
          </a-form-item>
        </a-form>
        <a-alert v-if="actionError" type="error" :message="actionError" show-icon />
      </template>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import FlowerMarketAutoBanRule from './FlowerMarketAutoBanRule.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../../utils/axios'
import { accountDate } from '../../features/flower-market/useMarketSession'

const props = defineProps<{ token: string }>()
const emit = defineEmits<{ inspect: [id: string] }>()
const mode = ref<'violations' | 'bans'>('violations')
const userId = ref<number>()
const filter = ref<number>()
const items = ref<any[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)
const error = ref('')
const actionOpen = ref(false)
const target = ref<{ userId: number; username: string; active: boolean } | null>(null)
const reason = ref('')
const saving = ref(false)
const actionError = ref('')
let alive = true
let version = 0

const options = () => ({ headers: { Authorization: 'Bearer ' + props.token }, handleErrorLocally: true })
const data = (response: any) => {
  if (response.data?.success !== true) throw Error(response.data?.message || '请求失败')
  return response.data.data
}
const err = (e: any) => e.response?.data?.message || e.message || '请求失败'
const phases: Record<string, string> = {
  queued: '排队',
  prepare: '准备',
  friends: '核对好友',
  apply: '申请好友',
  accept: '通过申请',
  friends_verify: '确认好友',
  put: '上架水果',
  buy: '买入水果',
  proof: '核对成交',
  records: '核对成交',
  cancel: '取消未成交',
  release: '释放',
}
const phaseName = (phase: string) => phases[phase] || '交割中'
const rowKey = (row: any) => (mode.value === 'bans' ? row.userId : row.id)
const columns = computed(() => [
  { title: '网站用户', key: 'user' },
  ...(mode.value === 'bans'
    ? [
        { title: '封禁原因', dataIndex: 'reason', key: 'reason' },
        { title: '类型 / 到期时间', key: 'banType' },
      ]
    : [
        { title: '游戏角色', key: 'account' },
        { title: '顶号时阶段', key: 'role' },
        { title: '订单', key: 'order' },
        { title: '封禁状态', key: 'status' },
      ]),
  { title: mode.value === 'bans' ? '封禁时间' : '记录时间', key: 'time' },
  { title: '操作', key: 'action' },
])

async function load() {
  const request = ++version
  const token = props.token
  loading.value = true
  error.value = ''
  try {
    const result = data(
      await axios.get('/api/admin/flower-market/' + mode.value, {
        ...options(),
        params: { page: page.value, limit: 20, userId: filter.value },
      }),
    )
    if (alive && request === version && token === props.token) {
      if (!Array.isArray(result.items)) throw Error('返回格式异常')
      items.value = result.items
      total.value = Number(result.pagination.total)
    }
  } catch (e) {
    if (alive && request === version) {
      error.value = err(e)
      items.value = []
      total.value = 0
    }
  } finally {
    if (alive && request === version) loading.value = false
  }
}

function changeMode() {
  page.value = 1
  items.value = []
  void load()
}
function search() {
  filter.value = userId.value
  page.value = 1
  void load()
}
function reset() {
  userId.value = undefined
  filter.value = undefined
  page.value = 1
  void load()
}
function pageChanged(value: number) {
  page.value = value
  void load()
}
function openAction(row: any) {
  target.value = {
    userId: Number(row.userId),
    username: row.username,
    active: mode.value !== 'bans' && !row.banned,
  }
  reason.value = target.value.active ? '交易中顶号，管理员审核后封禁' : ''
  actionError.value = ''
  actionOpen.value = true
}
function closeAction() {
  if (!saving.value) {
    actionOpen.value = false
    target.value = null
  }
}

async function save() {
  if (saving.value || !target.value) return
  if (!reason.value.trim()) {
    actionError.value = '请填写操作原因'
    return
  }
  const selected = { ...target.value }
  const token = props.token
  saving.value = true
  actionError.value = ''
  try {
    data(
      await axios.put(
        '/api/admin/flower-market/bans/' + selected.userId,
        { active: selected.active, reason: reason.value.trim() },
        options(),
      ),
    )
    if (alive && token === props.token) {
      message.success(selected.active ? '已封禁果市并下架商品' : '已解除果市封禁')
      actionOpen.value = false
      target.value = null
      await load()
    }
  } catch (e) {
    if (alive && token === props.token) actionError.value = err(e)
  } finally {
    if (alive) saving.value = false
  }
}

watch(
  () => props.token,
  () => {
    ++version
    items.value = []
    actionOpen.value = false
    target.value = null
    void load()
  },
)
onMounted(load)
onBeforeUnmount(() => {
  alive = false
  ++version
})
</script>
<style scoped>
.hint{color:#64748b;font-size:13px;line-height:1.6;margin:0 0 12px}.filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}small{color:#64748b;overflow-wrap:anywhere}.market-moderation :deep(.ant-alert){margin-bottom:12px}.market-moderation :deep(.ant-table-cell){overflow-wrap:anywhere}
</style>
